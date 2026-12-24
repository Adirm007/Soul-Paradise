import * as T from '../three.module.js';
import {group,box,rod,cylinder,shade,batch} from '../materials.js';
import {cityPalette,lotFrame,transferMarket,registerSettlementRim} from './terrain-skin.js';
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
// 聚落外沿按岩层走向排布。先留出过街桥与对岸门楼的整段缺口，
// 再向内错开崖脚与碎石滩。所有尺寸都在沿岸局部坐标中计算。
function townEscarpment(k,c,kind,low) {
  const {town:t,width,depth,seed}=c;
  if(t.water)return;
  const snow=kind==='snow',mine=kind==='mine';
  const rock=snow?'granite':'basalt',tint=snow?0xacbdcd:mine?0x777f97:0x828694;
  function bank(x,z,yaw,span,gate,front=false) {
    k.withTransform({x,z,yaw},()=>{
      const end=span/2+8;
      let left=-end;
      for(let i=0;left<end;i++){
        const code=stableCode([seed,kind,x,z,i].join('/'));
        if(gate&&left===-10)left=10;
        const a=left,b=Math.min(gate&&left<0?-10:end,left+12+code%12);
        left=b;
        if(b-a<5)continue;
        const u=(a+b)/2,w=b-a+3;
        const skew=((code>>>8)%19-9)*.026,reach=10+((code>>>16)%7);
        const depth=10+((code>>>12)%6);
        const peak=front?-4+code%6:(snow&&low<-20?8:mine?11:15)+((code>>>5)%14)+5*Math.cos(u*.09+yaw);
        const lift=peak-low,step=low+lift*(.54+((code>>>20)%17)*.01);
        const toe=front?peak-3:Math.min(step-2,2+code%8);
        // 粗砌底层没入河床，出露的折面和断口用同批次的低模山脊。
        k.withTransform({x:u,z:-reach-4,yaw:skew},()=>{
          k.box(rock,0,(low+step)/2-1,0,w,step-low+2,depth,0,0,0,tint);
          const ledge=(id,px,base,pz,wide,h,d,angle=0)=>{
            if(k.hasModel(id))k.addModel(id,{x:px,y:base,z:pz,w:wide,h,d,yaw:angle,lod:1,lights:false,tint});
            else k.box(rock,px,base+h*.45,pz,wide,h*.9,d,.06,angle,.09,tint);
          };
          ledge(code&1?'nature.strataRidge':'nature.faultBand',0,step-3,0,w+2,peak-step+4,depth+2);
          ledge('nature.faultBand',-skew*w,low-1,depth*.42,w*.92,step-low+4,depth*.74,-skew*1.6);
          ledge('nature.strataRidge',skew*w*.66,low-1,reach-2,w*.83,toe-low+1,6,-skew);
          if(snow){
            // 雪从岩肩滑向脚下，保留背风面裸岩。
            ledge('nature.snowApron',0,step-1.6,depth*.49,w*.86,4.8,depth*.82,-skew);
            ledge('nature.snowApron',skew*w*.66,toe-2,reach-1,w*.78,3.4,6,-skew);
          }else if(c.lod){
            ledge('nature.scree',0,toe-2,reach-1,w*.7,2.7,5,-skew);
          }
        });
      }
    });
  }
  if(kind!=='gorge')bank(0,-depth/2,0,width,t.north);
  for(const side of both)bank(side*width/2,0,-side*Math.PI/2,depth,side<0?t.west:t.east);
  if(mine)bank(0,depth/2,Math.PI,width,true,true);
}

function lowerCity(k,c) {
  const {width:w,depth:d,roads,span,neck,seed}=c;
  const profile=c.terrainProfile||(span?'gorge':roads.some(r=>r.kind==='quay')||c.tags?.includes('harbor')?'harbor':
    roads.some(r=>['winch','zipline','rope'].includes(r.kind))?'canopy':
    c.weather?.kind==='snow'||c.tags?.includes('cable_closed')?'sinkhole':
    roads.some(r=>['kiln','iron','tunnel'].includes(r.kind))?'volcanic':'plains');
  const drop=Math.max(0,...roads.flatMap(r=>r.path.map(p=>-p.y)));
  const box=(mat,x,y,z,a,h,b,tint,rx=0,ry=0,rz=0)=>k.box(mat,x,y,z,a,h,b,rx,ry,rz,tint);
  const hw=w/2,hd=d/2;
  const town=c.town;
  const cut=(side,x)=>town&&(town.water||Math.abs(x)<12&&(side<0?town.north:town.south));
  const cliff=(side,z)=>town&&(town.water||Math.abs(z)<13&&(side<0?town.west:town.east));

  if(profile==='cavern') {
    // 莫恩霍尔：地下三百米天然溶洞——四壁围合岩墙、辉光矿脉、洞顶垂悬钟乳与无源白昼裂隙，绝不放室外盒房。
    box('basalt',0,-26,0,w+260,1.2,d+260,0x1d2028);
    box('basalt',0,-13.5,0,w-.2,26,d-.2,0x3c414d);
    if(town) {
      townEscarpment(k,c,'mine',-26);
      box('water',0,-18,hd+16,w+90,.6,24,0x233c4d);
      return;
    }
    for(const side of both) {
      for(let i=-5;i<=5;i++) {
        const x=i*(w/9),code=stableCode([seed,'cav',side,i].join('/'));
        if(cut(side,x)) continue;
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
        if(Math.abs(z)<5||cliff(side,z)) continue;
        const x=side*(hw+10+(code%4)),h=24+(code%9)*1.3;
        k.cylinder('basalt',x,h*.38-8,z,4.8,6.8,h+14,7,0x353b48);
        if(c.lod && j<=1) {
          k.cylinder('weatheredStone',x-side*3.2,h*.84,z,.18,1.9,6.8+(code%4),6,0x545d6e);
          k.box('daylight',x-side*4.6,h*.72,z,.55,4.2,2.6,0,0,0,0xcfe9ff);
        }
      }
      // 矿井南缘下方发光暗河与深矿轨槽
      box('water',0,-18,hd+16,w+90,.6,24,0x233c4d);
      if(!cliff(side,0)) box('iron',side*(hw+3),-8,0,1.2,18,d+6,0x494d59);
    }
    return;
  }

  if(profile==='gorge' || profile==='gorge_water') {
    // 布莱克韦尔：黑水大峡谷与层叠九桥——垂直黑石崖壁、下方低跨石桥与煤气灯串、峡底翻涌雾河。
    const riverY=profile==='gorge_water'?-7.5:-34;
    box('water',0,riverY,0,w+280,1.2,d+320,0x1a2c38);
    if(c.lod&&!town) for(let i=-6;i<=6;i++) box('daylight',i*14,riverY+.75,((i*17)%5-2)*12,9,.18,1.8,0x7399ab);
    // 东西峡谷绝壁（垂直拔起，显出骑跨峡谷的惊险纵深）
    if(town)townEscarpment(k,c,'gorge',riverY);
    else for(const side of both) {
      for(let j=-6;j<=6;j++) {
        const z=j*14,code=stableCode([seed,'gorge',side,j].join('/'));
        if(cliff(side,z)) continue;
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
      box('basalt',0,(riverY-.5)/2-(town?.25:0),0,w-.4,Math.abs(riverY)+.5,d-.4,0x363a45);
      if(town) {
        for(const side of both)for(let u=-hw+7;u<hw;u+=15){
          const code=stableCode([seed,'buttress',side,u].join('/'));
          if(cut(side,u))continue;
          regional(k,'nature.faultBand',{x:u,y:riverY-1,z:side*(hd-.5),yaw:side<0?Math.PI:0,
            w:15+code%7,d:5+code%4,h:Math.abs(riverY)*(.66+.03*(code%10)),lod:1});
        }
      } else for(const side of both) for(let u=-hw+6;u<hw;u+=10) {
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
        if(town) {
          if(bx)regional(k,'arch.cornerHouse',{x:bx,y:dy+.1,z:bz-1.6,w:8,d:5,lod:1,lights:false});
          continue;
        }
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
    if(c.lod&&!town?.water) for(let i=-9;i<=9;i++) for(let j=-3;j<=3;j++) {
      const z=hd+8+j*12+((i*7)%5),x=i*11;
      if(z>hd+3) box('daylight',x,seaY+.65,z,4.8,.12,.55,0xbde4f0);
    }
    // 码头石岸基座（河口桥颈两侧分段承托）
    const bankW=neck?w/2-neck.halfLength:w;
    for(const dir of neck?both:[0]) {
      const cx=dir*(w-bankW)/2;
      box('weatheredStone',cx,(seaY-4)/2-(town?.25:0),0,bankW-.1,Math.abs(seaY)+4,d-.1,0x5c6068);
      for(const s of both) for(let px=cx-bankW/2+4;px<=cx+bankW/2-4;px+=6) {
        if(cut(s,px)) continue;
        k.cylinder('darkWood',px,seaY/2-.6,s*(hd+1.1),.38,.46,Math.abs(seaY)+3.2,8,0x4b382e);
      }
    }
    // 停泊在南/东水面旁的真实铁壳/木壳船体与桅杆（就在俯瞰和码头视线里！）
    const ships=profile==='harbor_cliff'?[[-28,hd+22,0.18],[30,hd+26,-0.12]]:[[-28,hd+13,0.08],[24,hd+15,-0.1],[hw+15,4,Math.PI/2]];
    for(const [sx,sz,syaw] of town?[]:ships) {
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
      if(cut(-1,x)) continue;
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
    box('granite',0,(low-.4)/2-(town?.25:0),0,w-.2,Math.abs(low)+.4,d-.2,0x5a6875);
    // 环绕北、东、西三面的天坑雪岩井壁
    if(town)townEscarpment(k,c,'snow',low);
    else {
      for(let i=-7;i<=7;i++) {
        const t=i/7,x=t*(hw+18),z=-hd-12-(1-t*t)*8;
        if(cut(-1,x)) continue;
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
        if(cliff(side,z)) continue;
        k.cylinder('granite',x,h*.4-6,z,5.2,7.2,h+12,7,0x536675);
        k.cylinder('snow',x,h*.86,z,4.6,5.8,2.2,7,0xdce9f5);
      }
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
      if(town?.water)continue;
      box('cinder',0,-3.2,lz,w+40,1.2,8.5,0x382420);
      if(town){
        // 热沟保留冷渣外皮。发光层仅从局部裂隙露出，避免俯瞰时连成过曝白带。
        box('lavaGlass',0,-2.5,lz,w+36,.28,5,0xdd6336);
        for(let i=-8;i<=8;i++){
          const x=i*(w+36)/17,code=stableCode([seed,'seam',s,i]);
          const z=lz+(code%11-5)*.23;
          box('slagSeam',x,-2.34,z,7.8,.18,2+code%3,0xcb7c57,0,(code%5-2)*.15);
          if(code%3)box('cinder',x,-2.21,z+.3,4+code%3,.14,.46,0xff7135,0,(code%7-3)*.17);
          if(c.lod&&i%2===0)regional(k,'nature.basaltOrgan',{x,y:-3.35,z:lz+s*2.35,lod:1,scale:.67});
        }
      }else box('light',0,-2.45,lz,w+36,.35,3.2,0xff6224);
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
      if(cut(side,x)) continue;
      if(Math.abs(x)<6 && side>0) continue;
      const topY=profile==='canopy'?4+(code%7)*2.2:14+(code%7)*2;
      const trunkH=topY-low;
      k.cylinder('bark',x,low+trunkH*.5,z,1.8,3.1,trunkH,8,0x593728);
      if(town&&k.hasModel('nature.tree.giant.sylvane')) {
        const scale=.5+(code%7)*.048;
        k.addModel('nature.tree.giant.sylvane',{x,y:topY-19*scale,z,scale,yaw:i*1.38,lod:1});
        if(c.lod)regional(k,'nature.vine.hang',{x:x+2,y:topY-5,z:z-side*2,scale:1.9,lod:1});
      }else{
        k.ball('leaf',x,topY,z,6.8+(code%4),3.6,6.5,code%2?0x457348:0x345e3d);
        if(c.lod) k.ball('moss',x+2.4,topY-3.2,z-1.8,5.4,2.8,5.2,0x5c8b52);
      }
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
    if(town?.water)return;
    if(town?.north) {
      for(const side of both) {
        box('granite',side*(hw+20)/2,1.3,-hd-6,hw+10,3.2,12,0x6e6c70);
        box('granite',side*(hw+30)/2,3.4,-hd-17,hw+20,7.2,12,0x5b5a5f);
      }
    } else {
      box('granite',0,1.3,-hd-6,w+30,3.2,12,0x6e6c70);
      box('granite',0,3.4,-hd-17,w+50,7.2,12,0x5b5a5f);
    }
    for(let i=-6;i<=6;i++) {
      const x=i*11,code=stableCode([seed,'yn',i].join('/'));
      if(Math.abs(x)<7||cut(-1,x)) continue;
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
    if(profile==='harbor_slope'&&!town?.south) {
      box('water',0,-2.1,hd+36,w+260,.8,72,0x20455a);
      return;
    }
    for(const [tier,ty,tz] of [[1,-4.2,hd+10],[2,-9.2,hd+23]]) {
      if(town?.south)continue;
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

  // 奥尔登平原麦城：金黄麦田梯地、灌溉渠与暖色白石红瓦屋群。
  const low=-drop-8;
  box('thatch',0,low-.5,0,w+320,1,d+320,0x9b824a);
  box('sandstone',0,(low-.4)/2,0,w-.2,-low,d-.2,0x9c8e78);
  for(const side of both) {
    // 城外金黄条田与白石矮墙
    for(let i=-6;i<=6;i++) {
      const x=i*14,z=side*(hd+14),code=stableCode([seed,'pl',side,i].join('/'));
      if(cut(side,x))continue;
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

// 共用 city-kit 的实例池和材质租约。清单未就绪时仍保留地形、可走路面和门牌。
function regional(k,id,options={},fallback) {
  if(id&&k.hasModel(id)) k.addModel(id,options);
  else if(fallback) k.add(fallback,options);
}

function townPaving(k,c) {
  const {town:t,width:w,depth:d,streetLayout:form,seed}=c;
  const hw=w/2,hd=d/2;
  // Legacy towns only. Sink individual courses into the existing escarpment.
  for(let i=0,n=Math.ceil(w/5);i<n;i++) {
    const x=w*((i+.5)/n-.5),drop=1.2+((seed+i)%4)*.28;
    k.box(t.walk,x,-.025-drop/2,0,w/n,drop,d);
  }
  const lane=t.compact?4.4:t.plaza?6:5.2;
  // 材质按世界坐标投射。V 轴车辙铺纵路，横路沿 X 另嵌两道轮槽。
  const strip=(x,z,run,yaw)=>{
    k.withTransform({x,z,yaw},()=>{
      k.box(yaw?t.walk:t.lane,0,-.025,0,lane,.05,run,0,0,0,0xd4cbbd);
      for(const s of both) {
        if(yaw)k.box(t.walk,s*1.2,-.012,0,.28,.03,run,0,0,0,0x9d8b79);
        k.box(t.footing,s*(lane/2+.3),-.025,0,.6,.044,run);
        k.box(t.trim,s*(lane/2+.07),-.008,0,.08,.02,run);
        if(c.lod) for(let j=2;j<run-1;j+=5) {
          const along=j-run/2;
          k.box('iron',s*(lane/2+.3),-.008,along,.33,.016,.72);
          for(const n of [-1,0,1]) k.box('soot',s*(lane/2+.3),.002,along+n*.19,.24,.012,.08);
        }
      }
    });
  };
  const r=t.plaza?4.8:3.25;
  for(const s of both){
    strip(s*(hw+r)/2,0,hw-r,Math.PI/2);
    if(s<0?t.north:t.south)strip(0,s*(hd+r)/2,hd-r,0);
    // 沿街铺面与转角之间的排水和磨损。略暗的路肩与檐下干区共用一张连续铺装。
    k.box(t.footing,0,-.024,s*(hd-1.1),w,.025,2.2);
    for(const side of both) {
      const width=hw-r;
      k.box(t.walk,side*(hw+r)/2,-.026,s*(lane/2+1.96),width,.04,2.6,0,0,0,
        ((seed+side+s)&2)?0xc8b9aa:0xd6d3cb);
    }
  }
  k.box(t.plaza?'pilgrimSlab':t.lane,0,-.018,0,2*r,.04,2*r);
  if(t.plaza||t.water||form==='ore_spine') {
    const radius=t.plaza?3.25:2.15;
    const sides=form==='sun_court'?16:8;
    k.cylinder(t.walk,0,.002,0,radius,radius,.024,sides);
    for(const scale of [.39,.95])k.ring(t.accent,0,.014,0,radius*scale,.035,Math.PI/2);
    for(let i=0;i<sides;i++){
      const a=i*Math.PI*2/sides;
      k.withTransform({yaw:a},()=>{
        const long=i%2===0;
        k.box(long?t.trim:t.accent,0,.017,radius*.67,long?.16:.08,.016,radius*(long?.45:.25));
      });
    }
  }
  if(['kalmor','mornhall'].includes(t.id)||form==='ore_spine'){
    for(const s of both) {
      k.box('iron',0,.015,s*1.22,w,.045,.115);
      if(c.lod) for(let x=-hw+1;x<hw;x+=2)k.box('rust',x,.026,s*1.22,.2,.031,.38);
    }
  }
  if(t.id==='sylvane'){
    for(const x of [-hw*.78,0,hw*.78])for(const s of both){
      const h=c.terrainProfile==='canopy'?26:5;
      k.cylinder('bark',x,-h/2,s*(hd-2),1,2.4,h-.4,9);
      for(const sign of both)k.rod('splitLog',[x,-4,s*(hd-2)],[x+sign*5,-.5,s*hd],.38);
    }
  }
  if(c.ruined||!c.infill.some(p=>p.fixture==='market'))return;
  if(t.plaza||t.id==='yoimi') {
    regional(k,'street.festivalLine',{z:t.plaza?-5.6:-4.94,w:8.25});
  } else if(c.lod&&['sylvane','ashport','blackwell'].includes(t.id)){
    // 挂在两幢北铺的转角上，最低点高出地面三米。
    const north=[...c.doors,...c.infill].filter(p=>!p.fixture&&p.at.z<0)
      .sort((a,b)=>Math.abs(a.at.x)-Math.abs(b.at.x));
    if(north.length>=2){
      const a=north.find(p=>p.at.x<0)?.at,b=north.find(p=>p.at.x>0)?.at;
      if(a&&b){
        const dz=b.z-a.z;
        regional(k,'street.stringLights',{x:0,y:3.76,z:(a.z+b.z)/2+.3,w:9.4,yaw:-Math.atan2(dz,9.4)});
      }
    }
  }
}

// 临水区使用同一水位穿过各桥拱。沿真实台面四边对接垂直护岸，桥墩一直沉入河床。
function townShore(k,c) {
  const {town:t,width:w,depth:d,terrainProfile:land,lod}=c;
  const sea=land==='harbor'||land==='harbor_slope';
  if(!t.water&&!sea)return;
  const y=land==='harbor'?-2:-1.85;
  if(land!=='harbor')k.box('water',0,y-.3,0,w+240,.6,d+240,0,0,0,0x346875);
  for(const s of both)for(const eastWest of [true,false]){
    const width=eastWest?d:w,half=(eastWest?w:d)/2;
    const yaw=eastWest?s*Math.PI/2:s>0?0:Math.PI;
    k.withTransform({x:eastWest?s*half:0,z:eastWest?0:s*half,yaw},()=>{
      k.box('weatheredStone',0,-1.45,-.45,width,2.84,1);
      const n=Math.ceil(width/4);
      if(lod) for(let i=0;i<n;i++)regional(k,'arch.quayWall',{
        x:width*((i+.5)/n-.5),y:y-.16,z:-.2,w:width/n,h:-y+.12,lod:1});
      if(!eastWest&&s===1) {
        for(const dir of both){
          const x=dir*Math.round(width*.28);
          regional(k,'arch.fishingPier',{x,y:-1.65,z:2.7,yaw:Math.PI/2});
          regional(k,'street.quayBitts',{x:x+dir,y:-.2,z:4.3,yaw:Math.PI/2});
          regional(k,'street.mooredSkiff',{x:x+dir*3.3,y:y-.32,z:3.65,yaw:dir*.07});
          if(k.hasModel('arch.quaySteps'))k.addModel('arch.quaySteps',{x:x-dir*4,y:-1.8,z:2});
          else for(let i=0;i<10;i++)k.box('granite',x-dir*4,-.15-.18*i,.2+.4*i,3.6,.3,.4);
          if(lod)regional(k,'nature.bankRoots',{x:x-dir*8,y:y-.24,z:.8});
        }
      } else if(eastWest){
        regional(k,s<0?'arch.canalLock':'arch.waterwheel',{x:width*.29,y:y-.22,z:1.12,lod:1});
      }
      // 旧档没有手绘水域，沿驳岸外侧把墙根压进水下。避开正中的引道和系泊带。
      const code=stableCode([c.seed,s,eastWest,'quay'].join('/'));
      for(let j=-width/2+.31;j<width/2-.24;) {
        const bit=stableCode(code+'/'+j),run=1.22+bit%18*.13;
        const a=j;j+=run;
        const x=a+run*.5;
        if(Math.abs(x)<3.6||(!eastWest&&s===1&&Math.abs(Math.abs(x)-width*.28)<3.35)) continue;
        const depth=.72+.32*Math.sin(code*.01+x*.67)+.024*(bit%16);
        k.box('weatheredStone',x,y-.13,depth*.28,run+.08,.64,depth,.31,.043*(bit%5-2),0,0x746965);
        if(!lod||bit%4!==1)continue;
        for(let i=0;i<3+bit%4;i++) {
          const reach=.38+(bit>>>(3*i))%13*.034;
          k.ball('weatheredStone',x+.57*Math.cos(i*2.4),y-.24,depth*.48+.34*Math.sin(i*2.4),
            reach,.61*reach,reach*.78,sea?0x626367:0x656452);
        }
      }
    });
  }
}

function townSkyline(k,c) {
  const {town:t,depth:d,width:w,seed,streetLayout:form,coreLandmark:landmark}=c;
  const hd=d/2,hw=w/2,far={lod:1,lights:false};
  const base={alden:'sandstone',ashport:'weatheredStone',velk:'driftSnow',kalmor:'basalt',
    sylvane:'rootLoam',blackwell:'slate',mornhall:'granite',yoimi:'granite'}[t.id]??'stone';
  const crag={alden:'nature.ochreCap',ashport:'nature.seaReef',velk:'nature.snowApron',kalmor:'nature.gullyKiln',
    sylvane:'nature.buttressRoots',blackwell:'nature.faultBand',mornhall:'nature.strataRidge',yoimi:'nature.mossFalls'}[t.id];
  const ruin=c.ruined||form==='rebuilt_keep';
  if(t.water) {
    // 远岸延出镜头；孤立的灯台、民居、自流闸借低堤与后排街坊相接。
    const riverfront=t.id==='ashport'||t.id==='yoimi';
    for(const side of both) {
      const x=side*(hw/2+6),z=-hd-24;
      k.box(base,x,-2,z,hw+1.2,5,16);
      k.box(t.walk,x,.45,z,hw+1.3,.3,16);
      for(let i=0;i<4;i++){
        const u=side*(9+i*9),v=z-2-Math.cos(seed+i*2)*2;
        const house=i===3&&riverfront&&side>0?'arch.watchTower':
          t.id==='yoimi'?'arch.machiya':i%2?'arch.cornerHouse':'arch.redBrick.t2';
        regional(k,house,{...far,x:u,y:.6,z:v,yaw:side*.08});
        if(c.lod)regional(k,t.tree,{...far,x:u+side*3,y:.6,z:v+3.2,scale:t.id==='sylvane'?.42:.77});
      }
      for(let i=0;i<5;i++){
        const px=side*(hw+14+Math.sin(i+seed+side)*3),pz=(i-2)*13+side*2;
        if(!i||i===2)continue;
        regional(k,'nature.seaReef',{...far,x:px,y:-2.25,z:pz,scale:1+.44*Math.cos(seed+i+side),yaw:side*i});
        if(riverfront&&i===3)regional(k,'street.fishingBoat',{x:px-side*6,y:-2,z:pz,yaw:side*.8,lod:1});
      }
    }
  }
  // 沿北缘错开两级台基；中间给街口留出开阔视线。双岸越过水道再起抬升的对岸。
  for(const side of both) {
    const x=side*(12+seed%4),z=-hd-(t.water?15:5.5);
    const top=(side<0?1:3)+(seed%3),h=top+(t.water?3:32);
    k.box(base,x,top-h/2,z,11,h,10);
    k.box(t.footing,x,top-.15,z,11.4,.3,10.4);
    regional(k,'arch.slopeFoot',{x,y:top-2.14,z:z+4.15,w:10,lod:1});
    const house=ruin?'nature.roadRuin':side<0?(landmark??t.landmark):t.id==='yoimi'?'arch.machiya':
      t.id==='velk'?'arch.snowDome':t.id==='kalmor'?'arch.forgeTower':t.id==='mornhall'?'arch.mineBell':'arch.cornerHouse';
    regional(k,house??'arch.watchTower',{...far,x,y:top,z,yaw:-side*.12},'spire');
    if(c.lod) {
      regional(k,crag,{...far,x:x+side*3.2,y:top-1.15,z:z+4.6,scale:.77});
      regional(k,t.tree,{...far,x:x-side*4,y:top,z:z+3,scale:t.id==='sylvane'?.51:1.1});
    }
    // 两翼及南边留出过街带和相机视线。
    for(const sign of both) {
      const px=side*(hw+4.5),pz=sign*(hd-6);
      const level=t.water?-2:sign>0?-4.8:-.35;
      if(!t.water){
        if(['sinkhole','sinkhole_rim','gorge','gorge_water','cavern'].includes(c.terrainProfile)){
          k.box(base,px,level-16,pz,6,32,7,0,side*sign*.18);
          regional(k,crag,{...far,x:px,y:level-9,z:pz,w:11,h:9.4,d:10,yaw:side*.51});
        }else k.cylinder(base,px,level-16,pz,4.4,6,32,8);
      }
      regional(k,t.water?'nature.seaReef':sign>0?crag:t.tree,{...far,x:px,y:level,z:pz,scale:t.id==='sylvane'?.6:1.28});
      if(sign<0&&c.lod&&!t.water) {
        const industry={velk:'arch.heatPipe',kalmor:'arch.forgeFlue',mornhall:'nature.mileStele',
          sylvane:'nature.fernBed',yoimi:'street.stoneLantern',ashport:'arch.portBeacon'};
        regional(k,industry[t.id]??'nature.bush.3',{...far,x:px-side*2,y:level,z:pz+2.4});
      }
    }
  }
}

function townCrossing(k,c,road) {
  const {start:a,end:b,run,rise,width,kind}=road;
  const yaw=Math.atan2(b.x-a.x,b.z-a.z);
  k.withTransform({x:a.x,z:a.z,yaw},()=>{
    const count=Math.max(1,Math.round(run/8)),step=run/count;
    const bridge=kind==='bridge',lift=road.shaft,walk=kind==='gallery';
    const arch=bridge?'arch.canalSpan':'arch.canopyJoint';
    if((bridge||walk)&&k.hasModel(arch)) {
      const n=bridge?count:Math.max(1,Math.round(run/4));
      for(let i=0;i<n;i++) {
        k.addModel(arch,{z:run*(i+.5)/n,y:bridge?-2.4:-3.5,yaw:Math.PI/2,w:run/n,d:width,lod:c.lod===2&&i<2?0:1});
        if(i)for(const sign of both)k.cylinder(bridge?'weatheredStone':'splitLog',
          sign*width*.37,bridge?-2.6:-14,run*i/n,.34,.72,bridge?4.65:27.4,8);
      }
    } else if(lift) {
      const h=Math.abs(rise),lo=Math.min(0,rise),mid=run/2;
      // 两侧落台延到笼门，悬吊框架开口沿 Z，笼底与下方承台同高。
      for(const end of [0,1]){
        const y=end*rise,length=mid-1.16;
        k.box('darkWood',0,y-.2,end?run-length/2:length/2,width,.4,length);
        k.box('iron',0,y-.2,mid+(end?1:-1)*1.75,width+.8,.39,1.2);
        for(const s of both) {
          const x=s*width/2;
          k.rod('iron',[x,y+.95,end*run],[x,y+.95,mid+(end?1:-1)*1.25],.07);
          for(let j=0;j<=3;j++)k.cylinder('iron',x,y+.48,end*run+(end?-1:1)*j*length/3,.08,.09,1,8);
        }
      }
      const scaleY=(h+2.94)/(6.26-.575);
      if(k.hasModel('arch.liftHead'))k.addModel('arch.liftHead',{z:mid,y:lo-.575*scaleY,scale:[1.1,scaleY,1]});
      else k.add('lift',{z:mid,y:lo,h:h+3.25});
      for(const s of both) {
        k.box('iron',s*2,lo-12,mid,.45,24,3);
        k.rod('brass',[s*1.46,lo,mid],[s*1.46,lo+h+2.8,mid],.065);
      }
    } else {
      k.box(kind==='street'?c.town.lane:'darkWood',0,-.2,run/2,width,.4,run);
      for(const sign of both) {
        k.rod(c.town.trim,[sign*width/2,.97,0],[sign*width/2,.97,run],.075);
        for(let i=0;i<=count*2;i++)k.cylinder(c.town.trim,sign*width/2,.5,i*step/2,.09,.115,1.08,8);
      }
      for(let i=1;i<count;i++)k.box('weatheredStone',0,-15,step*i,width-.5,29.35,1.2);
    }
    // 相邻街区单独装卸，先在接缝外补上相同标高的门楼和路基。
    townLanding(k,c,run,rise);
    if(bridge)for(const sign of both)regional(k,'arch.portBeacon',{x:sign*(width/2+.48),z:run+.8,y:rise});
  });
}

function townLanding(k,c,run,y) {
  const t=c.town;
  if(t.id==='sylvane'){
    k.cylinder('bark',0,y-19,run+5,4.5,6,37,9);
    k.cylinder('splitLog',0,y-.38,run+5,6.5,6,.75,10);
    regional(k,'nature.tree.giant.sylvane',{y:y-.4,z:run+7,scale:.6,lod:1});
    regional(k,'arch.canopyJoint',{y:y-3.5,z:run+1.97,yaw:Math.PI/2,lod:1},'gallery');
    return;
  }
  k.box(t.footing,0,y-15.01,run+5,12,30,10);
  k.box(t.walk,0,y-.23,run+5,12.5,.46,10);
  regional(k,t.id==='yoimi'?'arch.torii.yoimi':'arch.stoneGate',{y,z:run+2,yaw:Math.PI,lod:1},'stoneArchway');
  for(const s of both) {
    regional(k,'arch.slopeFoot',{x:s*4.3,y:y-2.09,z:run,w:3.8,lod:1});
    if(c.lod)regional(k,t.tree,{x:s*4,y,z:run+6,scale:.76,lod:1});
  }
}

// 街区地面不穿过桥颈。承载路面只负责街外连接段，城区内的梯廊归挂点。
export function cityStreetBed(k,c,custom,ownsBed=false) {
  if(c.districtLayout) return;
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
  if(c.town) {
    townPaving(k,c);
    townShore(k,c);
    townSkyline(k,c);
  } else if(!customBed) {
    if(neck) {
      const bank=w/2-neck.halfLength;
      if(bank>0) for(const dir of [-1,1]) slab(dir*(w-bank)/2,bank);
      if(!custom) k.box('wood',0,-.18,0,neck.halfLength*2,.36,neck.halfWidth*2);
    } else if((!span && profile!=='canopy') || !custom) slab(0,w);
  }
  for(const road of c.roads) {
    const {width,path,shaft,steps,folded}=road;
    if(c.town&&(shaft||!road.rise)) {
      townCrossing(k,c,road);
      continue;
    }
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
    if(c.town) {
      const {start:a,end:b}=road;
      const yaw=Math.atan2(b.x-a.x,b.z-a.z);
      k.withTransform({x:a.x,z:a.z,yaw},()=>{
        const n=Math.ceil(road.run/4);
        for(let j=1;j<=n;j++){
          const z=road.run*(j-.5)/n,y=road.rise*(j-.5)/n-1.2;
          k.box(c.town.footing,0,y-14,z,width-.5,28,road.run/n+.02);
          for(const side of both)k.box('granite',side*(width/2-.3),y-.4,z,.6,1.55,road.run/n);
        }
        townLanding(k,c,road.run,road.rise);
      });
    }
  }
  if(custom||c.town) return;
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

// 十字口的市集地块已有 4×3 米占地，按母城用途改装，不向路面添新障碍。
function cornerTrade(k,t) {
  const fixture={
    alden:'street.cart',ashport:'street.mooringPost',velk:'nature.snowCedar',
    blackwell:'street.cart',mornhall:'street.oreCart',yoimi:'street.stoneLantern',
    sylvane:'street.streetPlanter'
  }[t.id];
  if(!fixture||!k.hasModel(fixture))return false;
  k.box(t.footing,0,.048,0,3.9,.096,2.86);
  const wharf=t.id==='ashport',lamps=t.id==='yoimi',grove=t.id==='sylvane';
  if(wharf){
    for(const s of both) {
      k.addModel(fixture,{x:s*1.32,y:.096,z:.82});
      k.add('barrelStack',{x:s*.93,y:.096,z:-.57,scale:.86});
    }
    k.rod('thatch',[-1.32,.69,.82],[0,.35,.82],.05);
    k.rod('thatch',[0,.35,.82],[1.32,.69,.82],.05);
  }else if(lamps){
    for(const s of both){
      k.addModel(fixture,{x:s*1.38,y:.096,z:.38});
      k.cylinder('lacquer',s*1.53,1.75,-.74,.072,.111,3.45,8);
    }
    regional(k,'street.stringLights',{y:2.81,z:-.74,w:3.06});
    regional(k,'street.flowerBox',{y:.096,z:.63});
  }else{
    if(t.id==='velk')k.addModel(fixture,{y:.096,w:2.62,d:2.37,h:4.7});
    else if(t.id==='alden'){
      k.addModel(fixture,{y:.096,z:-.45});
      for(const s of both)regional(k,'street.flowerBox',{x:s*.86,y:.096,z:.92});
    }else k.addModel(fixture,{y:.096,z:grove?.64:0,yaw:t.id==='blackwell'?.2:0});
    if(grove)regional(k,'nature.tree.oak',{y:.096,z:-.51,w:3.54,h:4.4,d:1.56});
    if(t.id==='velk')for(const s of both)
      regional(k,'nature.snowApron',{x:s*1.22,y:.096,w:1.29,d:2.32,h:.76});
  }
  return true;
}

// 市井小件与建筑共用门牌的占地表。行人走到地摊前，灯、推车与井沿不会落在脚点上。
function localSize(solid,yaw) {
  const cs=Math.abs(Math.cos(yaw)),sn=Math.abs(Math.sin(yaw));
  return {w:solid.localWidth??solid.width*cs+solid.depth*sn,d:solid.localDepth??solid.depth*cs+solid.width*sn};
}
function townFixture(k,lot,c) {
  const {town:t,lod}=c,{fixture,solid:{width:w,depth:d}}=lot;
  k.contact(0,0,0,w+.45,d+.5);
  if(fixture==='yard') {
    const {w:wide,d:deep}=localSize(lot.solid,lot.yaw);
    k.box(t.footing,0,.42,0,wide,.84,deep);
    for(const s of both)k.box(t.trim,s*(wide/2-.12),.92,0,.24,.24,deep);
    if(t.water){
      regional(k,'arch.fishingPier',{x:-wide*.21,y:.84,z:-deep*.14,scale:.88});
      regional(k,'street.mooredSkiff',{x:wide*.19,y:.86,z:.5,yaw:.55});
      regional(k,'street.winch.t2',{x:-wide*.23,y:.84,z:deep*.2});
      regional(k,'arch.portBeacon',{x:wide*.37,y:.84,z:-deep*.32});
      k.add('barrelStack',{x:0,y:.84,z:deep*.3});
    }else{
      regional(k,t.high?'nature.tree.giant.sylvane':'nature.roadRuin',{y:.84,scale:t.high?.54:1});
      regional(k,'nature.fernBed',{y:.84,x:wide*.25,z:deep*.25});
    }
    return;
  }
  if(fixture==='nursery'||fixture==='dock'||fixture==='smithy'){
    k.box(t.footing,0,.15,0,w,.3,d);
    if(fixture==='smithy'){
      k.add('boiler',{x:-.75,y:.3,scale:.89});
      k.add('pipes',{x:.65,y:.3,z:-.65});
      regional(k,'street.signSmith',{x:.99,y:.3,z:.6,scale:.8});
      k.box('light',-.75,.88,.89,.72,.14,.08);
    }else if(fixture==='nursery'){
      regional(k,'nature.tree.oak',{y:.3,scale:.75});
      regional(k,'nature.buttressRoots',{y:.3,scale:.67});
      regional(k,'nature.fernBed',{x:.55,y:.3,z:.82,scale:.8});
      regional(k,'nature.wardLamp',{x:-1.3,y:.3,z:.7,scale:.66});
    }else{
      regional(k,'street.signFish',{x:-.85,y:.3,z:-.42,scale:.9});
      k.add('barrelStack',{x:.88,y:.3,z:-.5});
      k.add('crates',{x:.31,y:.3,z:.72,scale:.68});
    }
    return;
  }
  if(fixture==='lamp') {
    if(t.id==='yoimi')regional(k,'street.stoneLantern',{},'gasLamp');
    else k.add('gasLamp',{city:t.id});
    return;
  }
  if(fixture==='market'){
    if(c.ruined){
      regional(k,'nature.fallenLog',{w:3.6,d:1.7},'crates');
      regional(k,'nature.fernBed',{z:.47});
      return;
    }
    if(c.map?.[0]?.id===c.district&&w>=4&&d>=3&&cornerTrade(k,t))return;
    const reed=['ashport','sylvane','alden'].includes(t.id);
    const cover=reed?'street.awningReed':'street.awningSilk';
    if(k.hasModel(cover)) {
      k.addModel(cover,{z:-.42,w:3.9});
      // 柜台上分格陈列当地作物、锻坯或鱼货。
      k.box('darkWood',0,.42,.54,3.3,.84,.94);
      k.box('wood',0,.88,.54,3.48,.12,1.08);
      for(let i=-1;i<=1;i++){
        const x=i*1.08;
        k.box('wood',x,.99,.55,1,.14,.84);
        k.box('darkWood',x,1.07,.98,1.04,.18,.08);
        const goods={smith:['iron','brass','copper'],fish:['slate','ice','copperPatina'],
          herb:['moss','leaf','velvet'],grocer:['lacquer','thatch','leaf']}[t.trade];
        for(let j=0;j<(lod?7:3);j++){
          const xx=x+(j%3-1)*.28,y=1.17+(j===6?.18:0),z=.39+(j>2?.33:0);
          if(t.trade==='smith')k.box(goods[i+1],xx,y,z,.24,.16,.31);
          else k.ball(goods[i+1],xx,y,z,.14,t.trade==='fish'?.08:.14,t.trade==='fish'?.26:.15);
        }
      }
      if(lod){
        const sign={smith:'street.signSmith',fish:'street.signFish',herb:'street.signHerb'}[t.trade];
        if(sign)regional(k,sign,{x:1.53,z:.95,w:.9,h:2.45});
        else regional(k,'street.flowerBox',{x:1.16,z:-.08,scale:.75});
      }
    }else k.add('marketStall',{});
    if(lod) {
      k.add('lantern',{x:-1.38,y:2.74,z:.6,scale:.7});
      k.add('crates',{x:-1.45,z:-.54,scale:.48});
    }
    return;
  }
  if(fixture==='street.coveredWagon'||fixture==='street.oreCart'&&w>4){
    regional(k,fixture,{w:fixture==='street.oreCart'?2.7:4.72},'crates');
    return;
  }
  if(d<2) {
    regional(k,fixture,{},'barrelStack');
    if(fixture==='street.streetPlanter'&&['alden','sylvane','yoimi'].includes(t.id)) {
      regional(k,t.id==='sylvane'?'nature.tree.oak':t.tree,{y:.5,scale:.45,lod:1});
    }
    return;
  }
  k.cylinder(t.footing,0,.05,0,1.78,1.8,.12,8);
  k.ring(t.trim,0,.12,0,1.56,.045,Math.PI/2);
  const wide=['arch.sunWell','arch.plazaFountain'].includes(fixture);
  regional(k,fixture,{y:.11,...(wide?{scale:.87}:{})},'sundial');
  if(t.compact)k.add('gasLamp',{city:t.id,x:1.22,y:.1,z:-1.04,scale:.9});
  if(lod&&!wide)for(const s of both){
    const id={ashport:'street.rope',velk:'nature.snowApron',kalmor:'nature.scree',sylvane:'nature.fernBed',
      blackwell:'street.flowerBox',mornhall:'nature.iceShard'}[t.id]??'nature.bush.1';
    regional(k,id,{x:s*1.1,y:.1,z:.94,w:.94,d:.67,h:.72});
  }
}

// 将门牌实尺矩形转回正脸坐标。转角屋沿 X 开门，世界宽深与正脸宽深互换。
function townHouse(k,c,lot) {
  const {town:t,lod}=c,at=lot?.at??c.anchor,solid=lot?.solid??c.solid;
  if(!solid)return;
  const yaw=lot?.yaw??c.yaw,{w,d}=localSize(solid,yaw);
  const front=d/2-Math.hypot(solid.x-at.x,solid.z-at.z);
  const code=stableCode([c.cityId,lot?.id??c.owner]),type=c.shellKit;
  const services=c.services??[];
  const forge=type==='shellWorkshop'||type==='shellWarehouse';
  const sacred=type==='shellShrine'||type==='shellGuild';
  const hall=services.some(s=>['theater','inn','arena','station','school'].includes(s));
  const store=type==='shellShop'||type==='shellTavern'||services.includes('dock');
  const floors=lot?.stories??(at.z>0?1:hall?3:forge||sacred||!t.compact||code%2?2:1);
  const wall=code%3?t.wall:t.wing,trim=t.trim;
  const window=t.id==='yoimi'?'paperWindow':sacred?'stainedWindow':'glassWindow';
  const h=floors*3.25;
  k.withTransform({z:front},()=>{
    k.contact(0,0,-d/2,w+1.6,d+1.6);
    // 旧档没有独立摊位碰撞。在原补位地块内退一跨开檐铺，不向旧脚点加障碍。
    if(lot&&!c.infill.some(p=>p.fixture)&&lot===c.infill.find(p=>p.at.z<0)){
      const model=t.id==='yoimi'?'arch.machiya':'arch.cornerHouse';
      if(k.hasModel(model)){
        k.box(t.footing,0,.12,-d/2,w,.24,d);
        k.addModel(model,{z:-(d+4)/2,w,d:d-4,h:7.2});
        k.add('marketStall',{x:w*.24,y:.24,z:-2,city:t.id});
        k.add('gasLamp',{x:-1.4,y:.24,z:-.92,city:t.id});
        regional(k,'street.coveredWagon',{x:-w*.27,y:.24,z:-1.9},'crates');
        return;
      }
    }
    if(lot&&(lot.variant%3===0||code%5===1)){
      const model=t.id==='yoimi'?'arch.machiya':'arch.cornerHouse';
      if(k.hasModel(model)){
        k.addModel(model,{z:-d/2,w,d,h:lot.lowFront?5.6:8.6,lod:lot.lowFront?1:undefined});
        k.box(t.footing,0,.19,-d/2,w,.38,d);
        return;
      }
    }
    const tallRoof=['alden','velk','blackwell'].includes(t.id);
    const height=tallRoof?3:2.3;
    const roof=t.id==='yoimi'?'pagodaRoof':tallRoof||forge||code%3===0?'pitchedRoof':'hipRoof';
    // 前殿与偏房有独立檐高，基脚始终与 solid 重合。
    const wings=w>=12&&(hall||sacred||forge||code%3===0);
    const mid=wings?w*.55:w;
    const sections=wings?[[0,mid,h],...both.map(s=>[s*(w+mid)/4,(w-mid)/2,h>4?h-2.35:h-.45])]:[[0,w,h]];
    k.box(t.footing,0,.31,-d/2,w,.62,d);
    for(const [x,width,top] of sections){
      const heightRoof=x?1.45:height;
      k.box(x?t.wing:wall,x,(top+.62)/2,-d/2,width,top-.62,d);
      k.box(trim,x,top-.19,-d/2,width+.26,.31,d+.32);
      const tiles=code%4===0&&t.id!=='velk'?(t.id==='sylvane'?'moss':'slate'):t.roof;
      k.add(x?'hipRoof':roof,{city:t.id,x,y:top-.03,z:-d/2,w:width+.74,h:heightRoof,d:d+.9,mat:tiles});
      const n=Math.max(1,Math.round(width/2.8));
      for(let j=0;j<n;j++)regional(k,'arch.eave.'+t.id,
        {x:x+width*((j+.5)/n-.5),y:top-.59,z:.14,w:width/n});
      if(lod&&!x){
        regional(k,'arch.ridgeCap',{x,y:top+heightRoof-.18,z:-d/2,w:roof==='pitchedRoof'?width:width*.5});
        if(tallRoof&&top>4)for(const s of both)regional(k,'arch.dormer',{
          x:s*width*.24,y:top+.48,z:-d*.11,w:1.72,d:d*.22});
      }
    }
    const edge=sections.at(-1)[2];
    for(const s of both){
      const x=s*(w/2-.26);
      k.box(trim,x,edge/2,-d/2,.31,edge,d+.08);
      if(lod)regional(k,'arch.quoin',{x,z:0,h:edge-.33});
      for(let j=0;j<floors;j++){
        const wy=j*3.25+.83,wx=s*mid*.283;
        k.add(window,{city:t.id,x:wx,y:wy,z:.06,w:Math.min(1.92,mid*.18),h:1.7,lights:j===0&&!lot});
        if(wings&&wy+1.6<edge)k.add(window,{city:t.id,x:s*(mid+w)/4,y:wy,z:.06,w:1.45,h:1.7,lights:false});
        if(!lod)continue;
        if(wy+1.58<edge)for(const frac of [.25,.72]){
          k.add(window,{city:t.id,x:s*(w/2+.02),y:wy,z:-d*frac,yaw:s*Math.PI/2,w:1.5,h:1.65,lights:false});
        }
        k.add(window,{city:t.id,x:wx,y:wy,z:-d-.02,yaw:Math.PI,w:1.45,h:1.72,lights:false});
        if(j===1&&!forge&&code%2)regional(k,'arch.windowBox',{x:wx,y:wy-.5,z:.22});
      }
      if(lod&&t.id==='yoimi')regional(k,'street.paperLantern',{x:s*1.57,y:3.02,z:.66});
      if(lod&&t.id==='sylvane')regional(k,'nature.vine.hang',{x,y:edge-2.6,z:.26});
    }
    for(let j=1;j<floors;j++) {
      const y=j*3.25;
      k.box(trim,0,y-.1,-d/2,mid+.15,.19,d+.31);
      if(lod)regional(k,'arch.cornice',{y:y-.26,z:.1,w:mid+.18,h:.36});
      if(j===1&&(hall||!forge&&code%2===0)) {
        k.add('balcony',{city:t.id,y,z:.64,w:Math.min(4.4,mid*.48)});
        k.add(window,{city:t.id,y:y+.2,z:.03,w:1.68,h:2.32,lights:false});
      }else if(sacred)k.add('roseWindow',{y:y+1.52,z:.14,scale:.88});
    }
    k.add('doorFrame',{city:t.id,z:.04,w:1.94,h:2.62});
    k.box(t.footing,0,.036,.27,2.65,.09,.66);
    if(!lot||lod)shopHardware(k,c,1.46,.08);
    if(store||lot&&code%2) {
      if(k.hasModel('street.awning.stripe'))k.addModel('street.awning.stripe',{y:2.86,z:.15,w:mid*.84});
      else k.box('velvet',0,2.77,.77,mid*.84,.13,1.5,.24);
    }else if(sacred||hall) {
      k.add('arch',{w:3.2,h:3.2,z:.15,mat:t.footing});
      if(lod)regional(k,'street.stringLights',{y:3.13,z:.6,w:mid*.84});
    }
    if(forge){
      regional(k,'arch.forgeFlue',{x:w*.34,y:edge-.3,z:-d*.64},'chimney');
      if(lod)k.add('pipes',{x:-w*.31,y:edge-.14,z:-d*.58});
    }else if(sacred&&t.id!=='yoimi')k.add('spire',{y:h+height-.68,z:-d/2,scale:.62});
    else if(lod&&code%3===1)k.add('chimney',{x:w*.33,y:edge-.48,z:-d*.62,scale:.54});
    if(lod&&t.id==='velk')regional(k,'arch.heatPipe',{x:0,y:.11,z:-d-.26,w:w*.65,h:1.44,d:.56});
  });
}

export function commonCityInfill(k,lot,ctx) {
  if(ctx.town)return lot.fixture?townFixture(k,lot,ctx):townHouse(k,ctx,lot);
  const roll=stableCode([ctx.cityId,lot.id,lot.variant].join('/'));
  const w=Math.min(16,lot.solid.width-1.2),d=Math.min(12,lot.solid.depth-1);
  const floors=lot.stories||2,h=floors*3.3;
  const walls=['brick','plaster','sandstone','cedarWood','weatheredStone'];
  const roofs=['tile','slate','brick','copperPatina'];
  const wall=walls[roll%walls.length],roof=roofs[(roll>>>3)%roofs.length];
  k.box(wall,0,h/2,-d/2,w,h,d);
  k.add(roll%2?'pitchedRoof':'hipRoof',{y:h,z:-d/2,w:w+.8,d:d+.8,mat:roof});
  if(k.hasModel('arch.doorFrame.t2')) k.add('doorFrame',{z:.01,w:1.85});
  else k.box('darkWood',0,1.25,-.05,1.6,2.5,.18);
  for(const s of both) {
    k.box('darkWood',s*(w/2-.14),h/2,-.08,.26,h,.26);
    for(let f=0;f<floors;f++) {
      const wy=f*3.3+1.65;
      if(k.hasModel('arch.glassWindow.t2')) {
        k.add('glassWindow',{x:s*w*.28,y:wy-.82,z:.025,w:1.45,h:1.65,lights:f===0});
      } else {
        k.box('darkWood',s*w*.28,wy,-.06,1.45,1.65,.14);
        k.box('light',s*w*.28,wy,.02,1.15,1.35,.08);
      }
    }
  }
  // 檐口、条纹雨棚与招牌，保证非可进街屋同样具备商业级沿街细部。
  if(k.hasModel('street.awning.stripe')) k.addModel('street.awning.stripe',{y:2.79,w:w*.68});
  else k.box(roll%2?'velvet':'lacquer',0,2.85,.65,w*.68,.16,1.45,.24);
  if(ctx.lod) {
    shopHardware(k,ctx,w*.39,0);
    k.box('brick',w*.32,h+1.4,-d*.6,1.1,2.4,1.1);
  }
}

function shopHardware(k,ctx,x,z) {
  const sign='street.shopSign.'+(ctx.town?.id??ctx.cityId);
  if(k.hasModel(sign)) k.addModel(sign,{x,y:2.6,z});
  else k.add('signboard',{x,z:z+.75});
  if(ctx.lot) return;
  if(k.hasModel('street.lampPost.wall')) k.addModel('street.lampPost.wall',{x:-x,y:2.32,z});
  else k.add('lantern',{x:-x,y:2.55,z:z+.3});
}

export function commonCityFront(k,ctx) {
  if(ctx.lot) return lotHouse(k,ctx);
  if(ctx.town)return townHouse(k,ctx);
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
    shopHardware(k,ctx,w*.17,-.2);
    if(type==='shellWorkshop') k.add('pipes',{x:w*.4,z:-d/2,y:h});
    if(type==='shellWarehouse') k.add('crates',{x:-w*.41,z:.62});
  }
}

// 门槛为局部原点，+Z 朝街。整屋与拼装屋共用地方用材，避免整屋自带的琥珀花窗穿过换色。
// 按本地构件的后墙深度嵌入完整开间，底层独立给门套留出净宽。
const houseTraditions={
  alden:{trim:'timberFrame',upper:'plasterLime',accent:'sandstone',tile:'cedarShingle',
    bays:['SunArch','Colonnade','MillLoft'],roofs:['gable','hip','gable'],pitch:2.28},
  ashport:{trim:'darkWood',upper:'boardwalk',accent:'verdigrisCopper',tile:'slateRoof',
    bays:['NetLoft','TarWharf','IronLantern'],roofs:['mansard','shed','gable'],pitch:2.15},
  velk:{trim:'velkRedLacquer',upper:'plaster',accent:'frost',tile:'zincRoof',
    bays:['RedTimber','CopperPipe','IceWindow'],roofs:['gable','gable','hip'],pitch:2.93},
  kalmor:{trim:'castIron',upper:'brick',accent:'copperPipe',tile:'zincRoof',
    bays:['GlassKiln','IronArcade','BasaltBay'],roofs:['sawtooth','shed','flatTerrace'],pitch:1.85},
  sylvane:{trim:'rootBark',upper:'cedarShingle',accent:'bamboo',tile:'cedarShingle',
    bays:['CarvedRail','LeafScreen','HangHouse'],roofs:['hip','gable','shed'],pitch:2.46},
  blackwell:{trim:'castIron',upper:'plasterLime',accent:'copingStone',tile:'slateRoof',
    bays:['SlateBay','BookFront','GasLamp'],roofs:['mansard','gable','hip'],pitch:2.54},
  mornhall:{trim:'granite',upper:'retainAshlar',accent:'brass',tile:'rivetSteel',
    bays:['StoneWindow','OreFront','BellArch'],roofs:['flatTerrace','shed','gable'],pitch:1.64},
  yoimi:{trim:'timberFrame',upper:'plasterLime',accent:'lacquerRed',tile:'slateRoof',
    bays:['Koshi','Engawa','Noren'],roofs:['irimoya','gable','irimoya'],pitch:2.12}
};

function housePlan(ctx) {
  const {lot,shellKit,services=[]}=ctx;
  const culture=ctx.town?.id??ctx.cultureCityId??ctx.cityId;
  const city=Object.hasOwn(houseTraditions,culture)?culture:'alden';
  const style=houseTraditions[city],p=cityPalette(city);
  const seed=stableCode([city,lot.owner,lot.roof,...lot.facade.bays]);
  // 按街墙轴投影计数，不能依赖可见房屋、门的挂点顺序或帧间随机数。
  let phase=seed%3;
  if(lot.streetWall) {
    const walls=new Set([lot.streetWall]);
    let order=0;
    const anchor=l=>l.footprint[l.facade.edge],a=anchor(lot);
    for(const other of ctx.districtLayout?.lots??[]) {
      if(other.streetWall) walls.add(other.streetWall);
      if(other.streetWall!==lot.streetWall||other.owner===lot.owner) continue;
      const b=anchor(other);
      if((b.x-a.x)*Math.cos(lot.yaw)-(b.z-a.z)*Math.sin(lot.yaw)<0) order++;
    }
    // 每段依次取六种排列之一，长街过三户错一位。步长只有一或二，跨组也不会连用同款。
    const ids=[...walls].sort(),pattern=(stableCode([city,ids[0]])+ids.indexOf(lot.streetWall))%6;
    phase=(pattern+(pattern%2?1:2)*(order+Math.floor(order/3)))%3;
  }
  const use=shellKit==='shellWarehouse'||services.includes('warehouse')?'store':
    shellKit==='shellWorkshop'||services.includes('workshop')?'works':
    /^(shellShop|shellTavern|shellInn|shellGuild)$/.test(shellKit)||
      services.some(s=>/^(shop|inn|dock|tavern|station|theater)/.test(s))?'shop':
    lot.door?'home':['home','store','works'][phase];
  const wall=phase===1&&city!=='velk'?style.upper:p.wall;
  const roof=phase===2?style.tile:p.roof;
  const remap={plaster:style.upper,plasterLime:style.upper,brick:p.wall,stone:p.foot,
    timberFrame:style.trim,slateRoof:roof,clayRoofTile:roof,zincRoof:roof,terracotta:roof,
    cedarShingle:roof,yoimiBlackTile:roof,stainedAmber:phase===0?'frostedGlass':'obsidian',
    glass:phase===1?'slate':'obsidian'};
  const form=ctx.generated&&ctx.districtLayout?.terrain?.form,bindery=form==='L06';
  const glazing={L03:'glass',L05:'copperPatina',L06:'paper',L07:'frostedGlass',L11:'daylight',
    L12:'slate',L13:'copperPatina',L14:'paper'}[form]??'frostedGlass';
  if(form)Object.assign(remap,{stainedAmber:glazing,stainedGlass:glazing});
  if(bindery)Object.assign(remap,{light:phase===1?'paper':'slate',paper:'frostedGlass'});
  return {...style,city,wall,roof,foot:p.foot,phase,use,seed,remap,bindery,form,glazing};
}

// 小于一整开间时按真实余宽布窗，侧、背面也保留当地的窗形和格栅。暗窗用不透明背板。
function lotWindow(k,plan,bx,y,span,index,street,lod) {
  const {city,phase,trim,accent,seed}=plan;
  const use=y===0?plan.use:'home',high=use==='store',wide=use==='shop'||use==='works';
  const lit=!high&&(street&&wide?(index+(seed>>>7))%2===0:(index+(seed>>>7))%4===0);
  const pane=lit?(plan.bindery?'paper':city==='yoimi'?'paper':'light'):((seed+index)%3?'slate':'obsidian');
  const w=Math.min(span-.24,high?1.59:wide?2.65:[1.28,1.7,1.05][phase]);
  const h=high?.65:wide?1.62:city==='blackwell'?1.78:city==='ashport'?1.04:1.38;
  const cy=y+(high?2.14:wide?1.57:1.76),z=street?[.11,.25,.15][phase]:.08;
  const sill=cy-h/2,top=cy+h/2;
  k.box(trim,bx,cy,z/2,w+.14,h+.16,z+.08);
  const port=city==='ashport'&&!high&&!wide;
  if(port) {
    const r=Math.min(w,h)*.45;
    k.ring(accent,bx,cy,z+.07,r,.075);
    // 舷窗八边玻璃与铜圈共面。
    k.withTransform({x:bx,y:cy,z:z+.06},()=>{
      for(const turn of [0,Math.PI/4]) k.box(pane,0,0,turn*.012,r*1.36,r*1.36,.033,0,0,turn);
    });
  } else k.box(pane,bx,cy,z+.046,w-.08,h-.07,.045);
  k.box(trim,bx,sill-.05,z,w+.21,.13,.31);
  if(!street&&!lod) return;
  const bar=(u,v,bw,bh,tilt=0,mat=trim)=>k.box(mat,bx+u,cy+v,z+.093,bw,bh,.077,0,0,tilt);
  if(high) {
    for(const t of [-1,0,1]) bar(0,t*.18,w,.075);
    return;
  }
  if(plan.form==='L14'){
    for(const t of [-1,0,1])bar(0,t*h*.24,w,.065,0,'bamboo');
  }else if(plan.form==='L07'||plan.form==='L12'){
    for(const t of both)bar(t*w*.245,0,.083,h,0,plan.form==='L07'?trim:'bronze');
    bar(0,h*.22,w,.071);
  }else if(port) bar(0,-.06,w*.62,.061);
  else if(city==='alden'||city==='blackwell') {
    // 金穗圆肩与雾桥尖拱。深色券口遮住玻璃上角。
    const rise=city==='alden'?.19:.37;
    for(const s of both) {
      bar(s*w*.25,h/2-rise/2,Math.hypot(w/2,rise)+.09,.15,-s*Math.atan2(rise,w/2),accent);
      bar(s*w*.22,-.04,.055,h-.14);
    }
    if(city==='blackwell') bar(0,.09,w,.074);
    if(street&&span>w+.62&&use==='home')
      for(const s of both) bar(s*(w/2+.18),0,.245,h*.91,s*.04,accent);
  } else if(city==='sylvane') {
    const n=w>1.42?3:2;
    for(let j=0;j<n;j++) for(const s of both)
      bar(w*((j+.5)/n-.5),0,.055,Math.hypot(h,w/n),s*Math.atan2(w/n,h),accent);
  } else {
    const n=city==='yoimi'?Math.ceil(w/.21):city==='kalmor'||city==='mornhall'?4:3;
    for(let j=1;j<n;j++) bar(w*(j/n-.5),0,.057,h);
    if(city==='velk'||city==='yoimi'||city==='kalmor')
      for(const s of both) bar(0,h*s*(city==='velk'?.31:.22),w,.059);
    if(city==='mornhall') for(const s of both) bar(s*w*.43,0,.13,h+.29,0,accent);
  }
  if(!street) return;
  if(wide) {
    k.box(trim,bx,sill-.11,.26,w+.21,.18,.54);
    if(lod&&use==='shop') for(let j=0;j<3;j++)
      k.box(accent,bx+(j-1)*w*.23,sill+.08,.38,w*.17,.16+j*.05,.17);
  }
  if(use==='shop'||phase===1||city==='yoimi') {
    k.box(plan.roof,bx,top+.17,.31,Math.min(span-.04,w+.43),.11,.77,.26);
    for(const s of both) k.box(trim,bx+s*w*.39,top+.045,.27,.085,.102,.52,.44);
  }
}

function lotPortal(k,ctx,plan,len) {
  const {city,trim,accent,roof,use,phase}=plan;
  const goods=use==='store'||use==='works';
  const leaf=goods?'boardwalk':city==='yoimi'?'cedarWood':trim;
  // 门轴与门灯位置由 library 管理。门扇背板、侧柱和各地过梁在同一拾取组内。
  k.box(leaf,0,1.22,.022,1.56,2.44,.13);
  for(const s of both) {
    k.box(trim,s*.852,1.28,.1,.18,2.56,.29);
    k.box(accent,s*.852,.2,.12,.24,.4,.35);
    k.box(accent,s*.13,1.15,.133,.066,.29,.084);
    if(goods) {
      k.box(accent,0,1.2+s*.77,.124,1.53,.1,.065);
      k.box(trim,s*.39,1.18,.132,.105,1.64,.065,0,0,s*.43);
    } else if(city==='yoimi'||city==='kalmor'||city==='velk') {
      k.box(city==='yoimi'?'paper':'obsidian',s*.36,1.63,.103,.58,1.04,.046);
      k.box(trim,s*.36,1.63,.141,.062,1.04,.048);
      k.box(trim,s*.36,1.82,.141,.58,.068,.048);
    } else k.box(accent,0,1.23+s*.86,.103,1.48,.069,.062);
  }
  k.box(trim,0,1.21,.108,.055,2.39,.061);
  k.box(trim,0,2.48,.123,2,.185,.41);
  if(city==='blackwell'||city==='alden'||city==='sylvane') {
    const rise=city==='alden'?.24:city==='sylvane'?.35:.47;
    for(const s of both)
      k.box(accent,s*.495,2.54+rise*.5,.15,Math.hypot(1,rise),.146,.39,0,0,-s*Math.atan(rise));
    k.box(accent,0,2.53+rise,.194,.205,.241,.39);
  } else if(city==='yoimi') {
    for(let i=-2;i<=2;i++)
      k.box(i===0?trim:accent,i*.343,2.31,.397,.322,.528,.056,.075);
  } else if(city==='mornhall') {
    for(let i=-1;i<=1;i++) k.box(accent,i*.582,2.67,.16,.526,.29,.4);
  } else {
    k.box(roof,0,2.77,.31,2.17,.13,.87,.27);
    for(const s of both) k.box(accent,s*.76,2.6,.27,.109,.13,.61,.45);
  }
  if(use==='shop'||use==='works') {
    const smithInStreet=ctx.generated&&ctx.districtLayout?.terrain?.form==='L15'&&
      ctx.districtLayout.framing?.some(f=>f.asset==='street.signSmith'&&span(f.at,ctx.lot.footprint[2])<9);
    const id=use==='works'&&!smithInStreet?'street.signSmith':'street.shopSign.'+city;
    if(ctx.lod&&k.hasModel(id)) k.addModel(id,{x:Math.min(len*.38,1.36),y:2.45,z:.27,lights:false});
    if(use==='shop'&&city!=='yoimi'&&phase!==2) {
      const width=Math.min(len-.16,3.8);
      k.box(roof,0,3.01,.45,width,.1,1.02,.21);
      for(let i=-3;i<=3;i++) k.box(i%2?accent:trim,width*i/7,2.82,.94,width/7,.23,.074);
    }
  }
}

function lotRoof(k,lot,plan,frame,h) {
  const {x,z,w,d}=frame,{city,phase,roofs,roof,seed,trim,remap,use}=plan;
  const designed=lot.roof?.split('.')[2];
  const style=!lot.streetWall&&roofs.includes(designed)?designed:roofs[phase];
  const turn=style==='gable'?(phase===0||city==='blackwell'):
    style==='irimoya'&&phase===2;
  const over=lot.streetWall?.23:.54;
  const width=turn?d+.65:w+over,depth=turn?w+over:d+.65;
  const height=(style==='flatTerrace'?2.45:plan.pitch)+((seed>>>13)%5-2)*.12;
  const id='arch.roofModule.'+style+'.w'+(width<7.6?6:width<10.6?9:12);
  const options={x,y:h-.046,z,w:width,d:depth,yaw:turn?Math.PI/2:0};
  if(k.hasModel(id)) k.addModel(id,{...options,h:height,remap,lights:false,
    tint:[0xffffff,0xd2c6bd,0xcdd4e0][phase]});
  else k.add(style==='hip'?'hipRoof':'pitchedRoof',{...options,mat:roof});
  // 露台有楼梯间和晒架，折线顶已有老虎窗。炉管避开两者及前檐。
  if(style==='flatTerrace'||style==='mansard'||style==='irimoya') return;
  if(use==='works'||city==='velk'||(seed>>>17)%3===0) {
    const count=use==='works'?2:1;
    for(let i=0;i<count;i++) {
      const u=x+((seed&1)?1:-1)*(w*.23-i*.64),v=z-d*.16;
      const top=h+height+.54-i*.35,base=h+.12;
      k.box(use==='works'?'rivetSteel':plan.wall,u,(top+base)/2,v,.47,top-base,.48);
      k.box(trim,u,top-.13,v,.6,.16,.62);
      k.box(trim,u,top+.02,v,.41,.14,.42,0,0,0,0x716768);
    }
  }
}

function lotHouse(k,ctx) {
  const bay=ctx.districtLayout?.terrain?.junction?.fore.find(f=>f.owner===ctx.lot.owner);
  if(!bay)return buildLot(k,ctx);
  const d=lotFrame(ctx.lot).d;
  return k.withTransform({z:-bay.d,scale:[1,1,(d-bay.d)/d]},()=>buildLot(k,ctx));
}
// 药材行楼上的阴干架。落地的柱脚和店门共用原楼板，药草与手写标签向外垂。
function herbLoft(k,x,y,width,plan,j){
  const w=width-.16,{trim,roof}=plan,n=Math.max(3,Math.round(w/1.24));
  k.withTransform({x,y,z:.093},()=>{
    k.box('darkWood',0,1.43,.04,w,2.49,.194);
    k.box(trim,0,.21,.446,w+.17,.23,.893);
    for(let i=0;i<n;i++){
      const u=((i+.5)/n-.5)*w;
      k.box((i+j.dye)%3===0?'light':'copperPatina',u,1.585,.18,w/n-.137,1.9,.085);
      for(const a of both){
        k.box(trim,u+a*.217*w/n,1.57,.253,.047,1.94,.063);
        k.box(trim,u,1.73+a*.425,.252,w/n,.076,.058);
      }
      if((i+j.phase)%3===1)continue;
      k.rod('thatch',[u,2.446,.698],[u,1.996,.693],.025);
      for(let t=-1;t<=1;t++){
        k.rod('bamboo',[u,2.043,.693],[u+t*.187,1.49,.77],.033);
        k.ball('leaf',u+t*.163,1.57+.087*t,.768,.174,.321,.151,t===0?0x81955c:0xb1b266);
      }
      k.box('parchment',u+.133,1.943,.862,.167,.296,.036,0,0,-.16);
    }
    for(let i=0;i<=n;i++){
      const u=(i/n-.5)*w;
      k.box(trim,u,1.409,.267,.123,2.647,.242);
      k.rod(trim,[u,1.95,.249],[u,2.645,1.108],.063);
      k.box(trim,u,.743,.798,.112,.917,.131);
    }
    for(const h of [.52,.784,1.059,2.439])k.box(trim,0,h,.743,w+.11,.097,.129);
    k.box(roof,0,2.831,.615,w+.313,.156,1.386,.223);
    k.box('cedarWood',0,2.648,1.267,w+.38,.166,.201);
  });
}

function buildLot(k,ctx) {
  const {lot,lod}=ctx,frame=lotFrame(lot),{x,w,z,d,polygon,x0,z1}=frame;
  const plan=housePlan(ctx),{city,trim,phase}=plan;
  const stories=Math.max(1,lot.stories);
  const floor=3.22+phase*.13,h=stories*floor;
  if(ctx.generated&&ctx.districtLayout?.terrain?.form&&isWorkCourt(lot))
    return workCourt(k,ctx,frame,plan);
  if(lot.service && !lot.door) {
    k.add('marketStall',{x,z,scale:Math.min(1,w/3.5,d/2.4),city});
    if(lod) k.add('crates',{x:x0+.5,z});
    return;
  }
  // 窄排屋间插入当地开间。相邻的整屋用不同山墙、檐高和进深，单层宅不压扁双层窗。
  let house=lot.facade.bays[0];
  const row=house?.startsWith('arch.rowhouseNarrow.');
  if(row&&lot.streetWall&&stories>1)
    house='arch.rowhouseNarrow.s'+Math.min(3,stories)+'.w'+(phase===1?5:6);
  if(!lot.door&&(!row||stories>1&&phase!==0)&&
      /^arch\.(cornerBuilding|backyardWorkshop|rowhouseNarrow|overhangHouse)\./.test(house)&&k.hasModel(house)) {
    const inset=phase*.135;
    k.addModel(house,{x,z:z1-inset,w,d:d-inset,h:h+1.38+phase*.28,remap:plan.remap});
    // 临栈道的转角货栈在二层挑出卸粮雨棚，斜撑上墙，摊位、通路上不落柱。
    const market=transferMarket(ctx.districtLayout);
    if(market&&house.startsWith('arch.cornerBuilding.')&&stories>1&&
       Math.abs(market.elevation.y-lot.base.y)<.1) {
      const span=Math.min(4.6,w*.76),front=z1-inset;
      k.withTransform({x,z:front},()=>{
        k.box(trim,0,3.04,1.59,span+.13,.19,.2);
        for(const side of both) {
          const end=side*span*.35;
          k.box(trim,end,3.10,.66,.17,.16,2.14);
          k.rod(trim,[end,2.34,-.37],[end,3.06,1.48],.13);
        }
        for(let i=0;i<7;i++) {
          const u=(i-3)*span/7,mat=i%2?'paper':plan.accent;
          k.box(mat,u,3.43,.75,span/7+.01,.09,2.27,.24);
          k.box(mat,u,3.02,1.82,span/7+.01,.28,.07);
        }
      });
    }
    return;
  }
  const reverse=polygon.reduce((sum,a,i)=>{
    const b=polygon[(i+1)%polygon.length];
    return sum+a.x*b.z-b.x*a.z;
  },0)<0;
  for(let i=0;i<polygon.length;i++) {
    let a=polygon[i],b=polygon[(i+1)%polygon.length];
    if(reverse) [a,b]=[b,a];
    const len=Math.hypot(a.x-b.x,a.z-b.z);
    const front=i===lot.facade.edge;
    const yaw=Math.atan2(b.z-a.z,a.x-b.x);
    k.withTransform({x:(a.x+b.x)/2,z:(a.z+b.z)/2,yaw},()=>{
      const doorX=-.5*((a.x+b.x)*Math.cos(yaw)-(a.z+b.z)*Math.sin(yaw));
      k.box(plan.foot,0,.205,-.04,len,.41,.28);
      k.box(trim,len/2-.06,h/2,0,.17,h,.19);
      for(let f=0;f<stories;f++) {
        const y=f*floor,jetty=front&&f?[.04,.33,.15][phase]:0;
        const mat=f?plan.upper:plan.wall;
        k.box(mat,0,y+floor/2,jetty/2-.154,len+.04,floor,.29+jetty);
        k.box(trim,0,y+floor-.086,jetty,len+.1,.18,.34);
        if(jetty) {
          k.box(trim,0,y,jetty*.5,len,.21,.33+jetty);
          for(const s of both) k.box(trim,s*(len/2-.09),y+floor/2,jetty,.18,floor,.17);
        }
        k.withTransform({z:jetty},()=>{
          const space=front&&lot.door&&!f?[[-len/2,doorX-1.02],[doorX+1.02,len/2]]:[[-len/2,len/2]];
          for(const [left,right] of space) {
            const width=right-left;
            if(width<.74) continue;
            const bay='arch.facadeBayRegional.'+city+plan.bays[phase]+'.w45';
            const street=ctx.generated&&ctx.districtLayout?.terrain?.junction;
            if(front&&f===1&&width>3.54&&street?.form==='L09'&&street.shape==='court'){
              herbLoft(k,(left+right)*.5,y,width,plan,street);
              continue;
            }
            // 原件后墙位于局部 -0.8 m，避免窗与梁被外墙吞掉。每栋至多嵌一整开间。
            if(front&&width>=3.25&&width<=7.2&&f===(lot.door?1:0)&&k.hasModel(bay)) {
              k.addModel(bay,{x:(left+right)/2,y,z:.64,w:width-.12,h:floor-.04,d:.74,lights:false,
                remap:{stainedAmber:plan.form?plan.glazing:'paper',stainedGlass:plan.glazing,glass:phase?'slate':'paper',
                  ...(plan.bindery?{light:phase?'slate':'paper',paper:'frostedGlass'}:{}),
                  ...(city==='ashport'?{ashportBarnacle:'weatheredStone',ashportTarGranite:'granite'}:{}),
                  frostedGlass:city==='mornhall'?'paper':'frostedGlass'}});
              continue;
            }
            const pitch=front?[2.4,3.38,1.98][phase]:3.18;
            const n=Math.max(1,Math.floor(width/pitch+.35)),step=width/n;
            for(let j=0;j<n;j++) {
              const bx=left+step*(j+.5);
              const index=i*7+f*3+j+(left>0?1:0);
              if(j) k.box(trim,bx-step*.5,floor/2+y,0,.12,floor,.164);
              lotWindow(k,plan,bx,y,step,index,front,lod===2);
            }
          }
        });
      }
    });
  }
  if(lot.door) lotPortal(k,ctx,plan,w);
  lotRoof(k,lot,plan,frame,h);
}

// 旧资料中 service 也可能是普通服务摊，仍沿用原来的小摊渲染。
function isWorkCourt(lot) {
  const goods=lot.facade?.bays?.[0];
  return lot.service&&!lot.door&&lot.footprint.length===4&&lot.facade.edge===2&&
    (goods==='arch.forgeFlue'||goods?.startsWith('street.')||goods?.startsWith('interior.'));
}

registerSettlementRim(settlementRim);

// 聚落独有。以实际三角网和路口净空为准，低处逐段埋脚，不另算一张近似高度图。
export function settlementRim(parent,bed,seed,lod) {
  const {layout,at,form,water,waterAt,clearance}=bed;
  if(!form) return;
  const k=bed.kit();
  const terrace=form==='L04',wet=water!==null;
  // 木栈转台原先仅在两条长边的端头各托一根横梁。沿折线补落水排桩，
  // 长边以斜托接回梁底。桩脚取河床，跨区坡道及下穿台面上方留完整净空。
  if(wet) for(const slab of layout.surfaces) {
    if(slab.elevation.kind!=='flat'||slab.kind!=='boardwalk') continue;
    const top=slab.elevation.y,ring=slab.outline;
    const sign=Math.sign(ring.reduce((v,b,i)=>v+ring.at(i-1).x*b.z-ring.at(i-1).z*b.x,0));
    const deck=parent.children.find(o=>o.name==='bridge/'+slab.id);
    const kit=deck?bed.kit():k;
    for(const [j,a] of ring.entries()) {
      const b=ring[(j+1)%ring.length],len=span(a,b);
      if(len<1.08) continue;
      const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len,n=Math.ceil(len/3.56);
      for(let m=0;m<n;m++) {
        const t=(m+.5)*len/n;
        const x=a.x+dx*t-sign*dz*.29,z=a.z+dz*t+sign*dx*.29;
        const p={x,z},bottom=at(p)-.39,h=top-bottom;
        if(h<.73||bed.links.some(r=>{
          if(Math.min(r.a.y,r.b.y)>=top-.6) return false;
          const u=Math.max(0,Math.min(1,((x-r.a.x)*r.x+(z-r.a.z)*r.z)/(r.d||1)));
          return Math.hypot(x-r.a.x-u*r.x,z-r.a.z-u*r.z)<r.r+.43;
        })) continue;
        kit.withTransform({x,z,y:top,yaw:Math.atan2(-dz,dx)},()=>{
          kit.cylinder('darkWood',0,-h/2,0,.138,.17,h,7);
          kit.box('darkWood',0,-.28,0,.45,.21,.47);
          // 长桁撑住两根桩间的整段面板。低水位露出扎箍，桩脚贯穿水线。
          const line=top-waterAt(p);
          kit.box('darkWood',0,-.224,-sign*.12,len/n+.018,.225,.184);
          if(line>.42&&line<h-.31) {
            kit.cylinder('darkWood',0,-line,0,.175,.192,.67,8,0x7c7267);
            kit.cylinder('iron',0,.19-line,0,.193,.198,.083,8);
            if(line>.93)kit.cylinder('iron',0,.31-line,0,.188,.191,.055,8);
          }
          if(h>1.24)for(const t of both)kit.rod('darkWood',[0,-1.02,0],[t*Math.min(.97,len/n*.42),-.16,0],.089);
        });
      }
    }
    if(deck) {
      const piece=kit.finish();
      piece.traverse(o=>{o.userData.noPick=true;});
      deck.add(piece);
    }
  }
  if(terrace) {
    // 前排整屋让视时保留门前第一阶砌脚。把花槽嵌在自家屋基内，
    // 两侧各让开门洞 1.24 m。坡下的垂藤贴石，不占可走面。
    for(const lot of layout.lots) {
      if(lot.service||lot.footprint.length!==4||lot.facade.edge!==2||
        layout.terrain.junction?.fore.some(b=>b.owner===lot.owner))continue;
      const [a,b]=lot.footprint.slice(2),w=span(a,b),yaw=lot.yaw;
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=lot.base.y;
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const root=(u,v)=>at({x:x+c*u+s*v,z:z-s*u+c*v});
      k.withTransform({x,y,z,yaw},()=>{
        const n=Math.ceil(w/1.18),step=w/n;
        for(let j=0;j<n;j++) {
          const u=(j+.5)*step-w*.5;
          const h=Math.max(.37,y-Math.min(...both.flatMap(t=>[-.9,0].map(v=>root(u+t*step*.5,v))))+.49);
          k.box('weatheredStone',u,-h/2,-.456,step+.012,h,.896);
          k.box('sandstone',u,-.035,-.43,step-.036,.137,.878);
          if(Math.abs(u)-step*.5<(lot.door?1.24:.38))continue;
          k.box('granite',u,.141,-.423,step-.064,.234,.669);
          for(const t of both){
            const q=u+t*step*.22,bit=stableCode([lot.owner,t,j]);
            k.ball('leaf',q,.28,-.37,.36,.21+bit%4*.037,.33,bit%3?0x88aa67:0x9bb761);
            if(lod===2&&bit%5)k.ball('plasterLime',q,.478,-.274,.124,.114,.117,bit%3?0xed8968:0xe5b658);
          }
        }
      });
    }
  }
  if(form==='L08') {
    // 湖岸用短缆连两根系船柱，防撞木跨过水线。沿外法线留在水中，
    // 连接端头的扫宽、宅基、低岸和其他平台均由 clearance 排除。
    for(const deck of layout.surfaces) {
      if(!['boardwalk','quay'].includes(deck.kind)||deck.elevation.kind!=='flat')continue;
      const ring=deck.outline,top=deck.elevation.y;
      for(const [i,a] of ring.entries()){
        const b=ring[(i+1)%ring.length],len=span(a,b);
        if(len<2.19)continue;
        const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
        const sign=Math.sign(ring.reduce((v,b,i)=>v+ring.at(i-1).x*b.z-ring.at(i-1).z*b.x,0));
        const p=u=>({x:a.x+u*dx+sign*.59*dz,z:a.z+u*dz-sign*.59*dx});
        for(let d=1.09;d<len-.79;d+=3.98) {
          const q=p(d),waterY=waterAt(q);
          if(top-waterY>2.4||top-waterY<.18||[-.84,0,.84].some(v=>clearance(p(d+v))<.39||at(p(d+v))>waterY-.16))continue;
          k.withTransform({...q,y:top,yaw:Math.atan2(-dz,dx)},()=>{
            for(const dir of both){
              const depth=top-at(p(d+dir*.84))+.58;
              k.cylinder('darkWood',dir*.84,(.68-depth)/2,0,.117,.176,.68+depth,8);
              for(const h of [.32,.51])k.cylinder('iron',dir*.84,h,0,.136,.136,.065,8);
              k.rod('wood',[0,.32,0],[dir*.84,.5,0],.047);
              k.box('darkWood',dir*.43,(waterY-top)*.5,0,.921,.28,.25);
            }
            k.ring('iron',0,.16,-.054,.17,.043);
          });
        }
      }
    }
  }
  if(terrace||form==='L08') for(const s of layout.surfaces) {
    if(s.elevation.kind!=='flat'||s.kind==='boardwalk') continue;
    const ring=s.outline,top=s.elevation.y;
    const sign=Math.sign(ring.reduce((v,b,i)=>v+ring.at(i-1).x*b.z-ring.at(i-1).z*b.x,0));
    for(const [i,a] of ring.entries()) {
      const b=ring[(i+1)%ring.length],length=span(a,b);
      if(length<1.3) continue;
      const nx=sign*(b.z-a.z)/length,nz=sign*(a.x-b.x)/length;
      const n=Math.ceil(length/1.42),w=length/n,yaw=Math.atan2(nx,nz);
      for(let j=0;j<n;j++) {
        const t=(j+.5)/n,x=a.x+t*(b.x-a.x),z=a.z+t*(b.z-a.z);
        const p={x:x+nx*.87,z:z+nz*.87};
        if(clearance(p)<.8) continue;
        const y=at(p),low=Math.max(y,wet?waterAt(p):-Infinity),drop=top-low;
        if(drop<.43) continue;
        const h=Math.min(1.46,drop*.74),toe=low+h;
        k.withTransform({x,z,yaw},()=>{
          k.box(wet?'granite':'weatheredStone',0,toe-h/2-.36,.58,w+.022,h+.72,1.19);
          k.box(wet?'boardwalk':'copingStone',0,toe,.64,w-.024,.16,1.28);
          if(wet) {
            if(j%2===0) k.cylinder('darkWood',0,low-.11,1.17,.105,.14,h*2+.78,7);
          } else {
            k.box('mud',0,toe+.09,.84,w-.06,.16,.67);
            for(let m=-1;m<=1;m++) {
              const u=stableCode([seed,s.id,i,j,m]);
              k.ball('leaf',m*w*.28,toe+.21,.75+(u%9)*.03,w*.27,.19+(u%6)*.046,.33,0xbed073);
              if(lod===2&&u%3) k.ball('plasterLime',m*w*.28,toe+.38,1.01,.082,.11,.09,0xf28769);
            }
          }
        });
      }
    }
  }
  // 扇坡两层之间还会留下宽不过一畦的裸土。另按等高线编花篱，
  // 避开每片屋基、台面和引路的缓冲区，边角不够放三株的整段略过。
  if(terrace) {
    const seen=[];
    // 当街与上层院落之间只隔一道陡坡时，沿下坡的工棚后檐再栽花木。
    for(const lot of layout.lots.filter(isWorkCourt)) for(const edge of [0,1,3]){
      const a=lot.footprint[edge],b=lot.footprint[(edge+1)%4];
      const w=span(a,b),dx=(b.x-a.x)/w,dz=(b.z-a.z)/w;
      const yaw=Math.atan2(-dz,dx);
      for(const depth of [1.1,2.37,3.64]) {
        const line=[];
        for(let t=-1.7;t<w+1.98;t+=.84) {
          const p={x:a.x+dx*t+dz*depth,z:a.z+dz*t-dx*depth};
          if(clearance(p)<.78||seen.some(q=>span(p,q)<.92))continue;
          const y=at(p);
          if(y<lot.base.y-1.38)continue;
          line.push({...p,y});
        }
        if(line.length<2)continue;
        for(const p of line){
          seen.push(p);
          const code=stableCode([lot.owner,p.x,depth]);
          const root=Math.min(p.y,...both.flatMap(t=>both.map(s=>at({x:p.x+t*.54,z:p.z+s*.54}))))-.43;
          const crown=p.y+.49;
          k.box('weatheredStone',p.x,(crown+root)/2,p.z,.85,crown-root,1.18,0,yaw);
          k.box('sandstone',p.x,crown,p.z,.86,.142,1.22,0,yaw);
          k.ball('leaf',p.x,crown+.28,p.z,.57,.42+code%3*.125,.66,code%3?0x859761:0xabb872);
          if(code%4===1){
            k.cylinder('darkWood',p.x,crown+.89,p.z,.061,.13,1.79,6);
            for(const t of both)k.ball('leaf',p.x+dx*t*.21,crown+1.76+t*.22,p.z+dz*t*.21,.62,.81,.65,t>0?0x97a865:0xad916c);
          }
          if(lod===2)for(const t of both)k.ball('plasterLime',p.x+t*.236,crown+.63,p.z+.27,.17,.14,.15,code%2?0xe58d72:0xeccb86);
        }
      }
    }
    for(const s of layout.surfaces) for(const [i,a] of s.outline.entries()){
      const b=s.outline[(i+1)%s.outline.length],len=span(a,b);
      if(len<2.8)continue;
      const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
      for(const step of [1.87,3.12,4.34]) {
        let row=[];
        for(let u=.27;u<len;u+=.72) {
          const p={x:a.x+dx*u+dz*step,z:a.z+dz*u-dx*step};
          if(clearance(p)<.67||seen.some(q=>span(p,q)<.66))continue;
          row.push(p);
        }
        if(row.length<3)continue;
        for(const [j,p] of row.entries()) {
          const code=stableCode([s.id,i,j,step]),y=at(p);
          seen.push(p);
          const h=.33+(code%13)*.025;
          k.box('weatheredStone',p.x,y-.22,p.z,.79,1.02,.82,0,Math.atan2(-dz,dx));
          k.ball('leaf',p.x,y+.36,p.z,.54,h,.52,code%2?0xb6ae63:0xb1bb81);
          if(lod===2&&code%4)for(const a of both)k.ball('plasterLime',p.x+a*.18,y+.43+h*.66,p.z+.11,.146,.13,.15,code%2?0xc75753:0xefb685);
        }
      }
    }
  }
  if(wet&&form!=='L07') mooredFleet(k,bed,seed);
  if(['L06','L11','L14','L15'].includes(form)) ledgeTrades(k,bed,seed);
  if(form==='L15') mesaRidge(k,bed,seed);
  if(layout.terrain.junction) tradeEdges(k,bed,lod,layout.terrain.junction);
  else workAprons(k,bed,parent);
  hillside(k,bed,seed,lod);
  const edge=k.finish();
  edge.name='settlement/rim/'+form;
  edge.traverse(o=>{o.userData.noPick=true;});
  parent.add(edge);
}

// 顺长街外缘找可落脚的空档。只占街面以外的坡地，在坡面打桩或砌台，
// 不延伸可走面。板台自身是沿街柜台，不作可进入的空房。
function ledgeTrades(k,bed,seed) {
  const {layout,form,at,clearance}=bed;
  const paper=form==='L06',winter=form==='L11',grain=form==='L14';
  // 前屋退场后仍能看见门槛两侧的书匣、备柴和压雪肩。
  // 都收在自家屋基内。低于窗台，进门的一段净空留足。
  if(grain) for(const lot of layout.lots) {
    // 晒谷场沿没有入户门的仓檐留一段低矮的筛谷槽，槽底退进基座。
    // 水槽与挑出的篾盘只占檐下，避开楼梯、装卸道和已有的街景件。
    if(lot.service||lot.door||lot.facade.edge!==2||lot.footprint.length!==4||
      layout.terrain.junction?.fore.some(b=>b.owner===lot.owner)) continue;
    const [a,b]=lot.footprint.slice(2),w=span(a,b),y=lot.base.y;
    if(w<3.4) continue;
    const yaw=lot.yaw,c=Math.cos(yaw),s=Math.sin(yaw),x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    const point=u=>({x:x+u*c+s*.39,z:z-u*s+c*.39});
    const blocked=p=>layout.framing.some(f=>span(p,f.at)<1.14)||bed.links.some(r=>{
      const t=Math.max(0,Math.min(1,((p.x-r.a.x)*r.x+(p.z-r.a.z)*r.z)/(r.d||1)));
      return Math.hypot(p.x-r.a.x-t*r.x,p.z-r.a.z-t*r.z)<r.r+.42;
    });
    const code=stableCode([seed,lot.owner]),n=Math.floor((w-.53)/1.18);
    k.withTransform({x,y,z,yaw},()=>{
      for(let i=0;i<n;i++) {
        const u=(i-(n-1)*.5)*1.18;
        if([-.53,0,.53].some(d=>blocked(point(u+d)))) continue;
        const depth=Math.min(6,Math.max(.22,y-at(point(u))+.31));
        k.box('weatheredStone',u,.17-depth*.5,.04,1.18,.34+depth,.73,0,0,0,0x846751);
        k.box('darkWood',u,.38,.071,1.18,.086,.77);
        const load=stableCode([code,i]);
        if(load%5===0)continue;
        if(load%5<=2) {
          // 竹筛搭在空槽上，偏到一侧晾晒，另一端露出细格筛网。
          const lean=.09+(load%13)*.012;
          k.box('wood',u,.55,.069,1.07,.23,.62,0,0,0,0xa36338);
          k.box('thatch',u,.69,.08,.99,.084,.59,0,0,0,0xe1bb76);
          for(const t of both)k.box('darkWood',u,.724,.08+t*.307,1.09,.127,.052);
          if(load%2)k.box('velvet',u+.11,.78,.21,.46,.06,.39,lean,.13,.09,0x9e4532);
          continue;
        }
        const h=.28+((code+i*11)%5)*.062;
        for(const t of both) {
          const x=u+t*.263;
          k.cylinder('thatch',x,.41+h*.5,.186,.234,.19,h,8,0xc99f67);
          k.cylinder('darkWood',x,.4+h*.74,.186,.237,.237,.052,8);
          k.ball('thatch',x,.41+h,.18,.21,.087,.21,0xecba74);
        }
      }
    });
  }
  if(paper||winter) for(const lot of layout.lots) {
    if(lot.service||lot.facade.edge!==2||lot.footprint.length!==4||
      layout.terrain.junction?.fore.some(b=>b.owner===lot.owner)) continue;
    const [a,b]=lot.footprint.slice(2),width=span(a,b);
    const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5,y=lot.base.y,yaw=lot.yaw;
    const c=Math.cos(yaw),s=Math.sin(yaw),bit=stableCode(lot.owner);
    k.withTransform({x,y,z,yaw},()=>{
      for(const t of both) {
        const edge=width*.5-.17,room=edge-(lot.door?1.14:.18);
        if(room<.64)continue;
        const w=Math.min(1.75,room),u=t*(edge-w*.5);
        const floor=at({x:x+c*u-s*.57,z:z-s*u-c*.57});
        const h=Math.max(.28,y-floor+.44);
        k.box('weatheredStone',u,-h*.5,-.414,w,h,.818);
        if(paper){
          if(layout.terrain.junction&&t===(bit%2?1:-1)){
            // 崖边的低窗座只放一束展纸，另一头留一小段坐凳，不再成排放箱。
            k.box('cedarWood',u,.17,-.4,w,.342,.71);
            k.box('darkWood',u,.374,-.397,w+.044,.088,.746);
            for(const r of both)k.rod('parchment',[u-w*.372,.51,-.404+r*.137],
              [u+w*.372,.51,-.404+r*.137],.09);
            k.rod('velvet',[u,.612,-.664],[u,.612,-.13],.04,0xa54836);
            continue;
          }
          k.box('wood',u,.21,-.4,w,.44,.68);
          for(const r of both)k.box('darkWood',u+r*(w*.5-.063),.29,-.39,.118,.6,.71);
          if((bit+t)%3===0) {
            k.box('parchment',u,.48,-.38,w*.76,.101,.494);
            k.box('velvet',u,.561,-.38,w*.8,.062,.531,0,.119,0,0x774e39);
            k.box('parchment',u+.084,.612,-.38,w*.206,.046,.311);
          } else {
            const n=Math.floor(w/.163);
            for(let i=0;i<n;i++){
              const dx=u+w*((i+.5)/n-.5)*.79,high=.23+((bit+i)%5)*.06;
              k.box('velvet',dx,.43+high*.5,-.38,w*.73/n,high,.41,0,0,0,
                [0x5b8887,0x963f2b,0xc09158,0x405577][(bit+i)%4]);
              k.box('brass',dx,.5,-.165,w*.61/n,.029,.041);
            }
          }
        } else {
          const layers=(bit+t)%3+1;
          for(let i=0;i<layers;i++)for(const r of both)
            k.rod('darkWood',[u-w*.49,.14+i*.225,-.38+r*.14],[u+w*.49,.14+i*.225,-.38+r*.14],.14);
          k.ball('snow',u,.055+layers*.225,-.41,w*.56,.182,.446);
          k.ball('snow',u-w*.19,.118,-.127,w*.43,.174,.18);
        }
      }
    });
  }
  const w=paper?2.63:winter?3.09:grain?2.71:3.74,d=paper?1.63:winter?1.26:1.57;
  const choices=[],used=[],racks=[];
  for(const slab of layout.surfaces) {
    if(slab.elevation.kind!=='flat'||!['street','plaza','terrace','yard'].includes(slab.kind))continue;
    const ring=slab.outline,y=slab.elevation.y;
    const sign=Math.sign(ring.reduce((v,p,i)=>v+ring.at(i-1).x*p.z-ring.at(i-1).z*p.x,0));
    for(const [i,a] of ring.entries()){
      const b=ring[(i+1)%ring.length],len=span(a,b);
      if(len<w+.38)continue;
      const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len,yaw=Math.atan2(-sign*dz,sign*dx);
      if(paper&&len>7) {
        // 挑出石壁的窄晒架。正对路口、背靠宅基或已经有栏板的段落断开。
        const q=(u,v)=>({x:a.x+dx*u+sign*dz*v,z:a.z+dz*u-sign*dx*v});
        const n=Math.floor(len/1.42),step=len/n;
        let lantern=false;
        for(let j=0;j<n;j++){
          const u=(j+.5)*step,p=q(u,0);
          if([-1,0,1].some(t=>clearance(q(u+t*(step/2-.14),.48))<.32)||
             at(q(u,.56))>y-.52||layout.framing.some(f=>span(f.at,p)<.46))continue;
          racks.push(p);
          const bit=stableCode([slab.id,i,j,seed]);
          k.withTransform({...p,y,yaw},()=>{
            k.box('darkWood',0,.27,-.21,step,.86,.38);
            k.box('wood',0,.746,-.24,step,.115,.57);
            for(const t of both) {
              const x=t*(step*.5-.106);
              k.box('wood',x,.56,-.29,.136,1.54,.12);
              k.rod('darkWood',[x,-.53,.02],[x,.64,-.44],.091);
            }
            k.box('darkWood',0,1.34,-.28,step,.11,.11);
            for(let t=-1;t<=1;t++) {
              const u=t*step*.29;
              k.box('plasterLime',u,1.072,-.196,step*.26,.528,.043,.18,0,0,
                (bit+t)%3?0xdcb88b:0x887f73);
              for(let j=0;j<3;j++)k.box('slate',u,1.24-j*.096,-.139-j*.017,.196,.038,.023);
            }
            if(!lantern&&len>11&&layout.framing.every(f=>!/[Ll]ight|[Ll]amp/.test(f.asset)||span(f.at,p)>3)){
              lantern=true;
              k.box('darkWood',0,1.42,-.46,.14,2.77,.15);
              k.box('darkWood',0,2.76,-.22,.16,.13,.83);
              k.addModel('street.lantern.t2',{z:.09,y:2.73,drop:2.33,groupLights:{main:true}});
            }
          });
        }
      }
      for(let u=w/2+.18;u<len-w/2-.12;u+=.42) {
        const p={x:a.x+dx*u,z:a.z+dz*u};
        const q=(l,r)=>({x:p.x+sign*(l*dx+r*dz),z:p.z+sign*(l*dz-r*dx)});
        if(racks.some(r=>span(p,r)<w*.5+.91)||clearance(q(0,d*.5))<d*.49)continue;
        if(layout.framing.some(f=>span(q(0,.57),f.at)<w*.5+.29))continue;
        const corners=[-1,-.5,0,.5,1].flatMap(t=>[.26,d*.5,d-.24].map(v=>q(t*(w*.5-.21),v)));
        if(corners.some(o=>clearance(o)<.2||at(o)>y+.08||at(o)<y-12))continue;
        const code=stableCode([slab.id,i,u,seed]);
        const distance=span(p,layout.spawn.at);
        choices.push({p,yaw,y,slab,q,code,rank:distance+code%17*.18});
      }
    }
  }
  for(const {p,yaw,y,slab,q,code} of choices.sort((a,b)=>a.rank-b.rank)) {
    if(used.some(o=>o.slab===slab||span(o.p,p)<6))continue;
    used.push({p,slab});
    const pose={...p,y,yaw};
    // 地基保留在坡脚，柜面、棚柱、挂灯按整件让视。
    k.withTransform(pose,()=>{
      for(const t of both){
        const u=t*(w*.5-.27),depth=Math.max(.7,y-at(q(u,d-.27))+.61);
        k.box(winter||paper?'darkWood':'granite',u,-depth/2,-d+.27,.37,depth,.41);
        if(depth>1.1) k.rod('darkWood',[u,-1.04,-d+.27],[u,-.19,-.06],.13);
        k.box('darkWood',u,-.17,-d*.5,.25,.29,d+.1);
      }
      k.box('boardwalk',0,-.055,-d*.5,w,.18,d+.046);
      k.box('darkWood',0,-.21,-d+.06,w,.22,.22);
    });
    bed.piece('lot','ledge/'+slab.id,kit=>kit.withTransform(pose,()=>{
      if(winter) {
        // 劈柴架朝外覆雪，背后挡风。交叉支柱夹紧每一层薪柴。
        for(const t of both) {
          const u=t*(w*.5-.22);
          kit.box('darkWood',u,1.13,-d+.11,.16,2.26,.18);
          kit.rod('wood',[u,.08,-.2],[u,1.46,-d+.04],.09);
          kit.rod('wood',[u,.08,-d+.04],[u,1.31,-.2],.09);
        }
        for(let i=0;i<5;i++) for(let j=0;j<10-i;j++) {
          const u=(j-(9-i)*.5)*.261,v=.22+i*.227;
          kit.rod(i%2?'darkWood':'wood',[u,v,-1.1],[u,v,-.18+Math.sin(i+j)*.074],.134);
        }
        kit.box('darkWood',0,2.12,-d/2,w,.14,d,.16);
        kit.box('snow',0,2.23,-d/2,w+.14,.15,d+.11,.16);
        for(const t of both)kit.ball('snow',t*1.18,.25,-.29,.54,.38,.38);
      } else if(grain){
        kit.box('wood',0,.38,-.39,w,.72,.71);
        kit.box('thatch',0,.78,-.42,w-.22,.21,.51);
        for(let j=-1;j<=1;j++) {
          const h=1.37+(j+1)*.19;
          kit.cylinder('thatch',j*.77,h/2,-1.04,.38,.32,h,8);
          kit.cylinder('darkWood',j*.77,h*.52,-1.04,.37,.38,.111,8);
          for(const t of both)kit.rod('thatch',[j*.77,h*.58,-1.07],[j*.77+t*.27,h+.16,-1.16],.13);
        }
      } else {
        const h=paper?2.81:3.13;
        for(const t of both) {
          const u=t*(w*.5-.14);
          kit.box('darkWood',u,h*.5,-d+.22,.2,h,.2);
          kit.rod('darkWood',[u,h-.74,-d+.22],[u,h-.21,-.17],.092);
        }
        kit.box('darkWood',0,h-.16,-.21,w,.18,.2);
        kit.box(paper?'slateRoof':'zincRoof',0,h,-d*.5,w+.21,.148,d+.18,.17);
        kit.box('darkWood',0,.39,-.53,w-.26,.73,.89);
        kit.box('wood',0,.84,-.51,w-.13,.16,.98);
        if(paper) {
          kit.box('wood',0,2.22,-1.32,w,.08,.11);
          for(let i=-1;i<=1;i++) {
            const x=i*.68,off=(code+i)%3*.09;
            kit.box('plasterLime',x,1.75,-1.27,.613,.92,.065,.08,0,0,i%3?0xf6d09e:0xe2aa6d);
            for(let j=0;j<3;j++)kit.box('slate',x,2-j*.14,-1.21,.31-off,.057,.034);
            kit.box(i%2?'velvet':'boardwalk',x,.99+off,-.47,.51,.14+off*2,.61,0,off,0,i%2?0x4f8386:0xd09359);
          }
          kit.addModel('street.lantern.t2',{x:.93,y:h-.22,z:-.19,drop:h-.62,groupLights:true});
        } else {
          kit.box('boardwalk',0,1.39,-d+.11,w-.21,2.73,.14);
          for(const t of both){
            const x=t*1.04;
            kit.box('iron',x,1.51,-.97,.13,1.27,.14);
            kit.box('brass',x,2.12,-.97,1.21,.06,.08);
            for(const a of both){
              kit.rod('iron',[x+a*.54,2.12,-.97],[x+a*.54,1.52,-.97],.025);
              kit.cylinder('brass',x+a*.54,1.52,-.97,.271,.18,.144,8);
            }
          }
        }
      }
    }));
    if(used.length>=3)break;
  }
}

// 方山商路下方的台状岩体。以顶缘的天然坡肩为起点，连到低处的碎岩坡；
// 高处砌寨墙和望火楼，视角反转时按独立岩堡让视。
function mesaRidge(k,bed,seed) {
  const {layout,clearance,at}=bed;
  const levels=layout.bands;
  const crown=Math.max(...levels),sites=[...bed.sites.values()].flat(),taken=[];
  const free=(p,r)=>clearance(p)>r&&!sites.some(s=>span(p,s.p)<s.width*.78+r);
  for(const slab of layout.surfaces) {
    if(slab.elevation.kind!=='flat'||slab.elevation.y<crown-1)continue;
    const y=slab.elevation.y;
    for(const [i,p] of slab.outline.entries()) {
      const end=slab.outline[(i+1)%slab.outline.length],len=span(p,end);
      const dx=(end.x-p.x)/len,dz=(end.z-p.z)/len;
      for(let u=1.25;u<len-.99;u+=2.59) {
        const x=p.x+dx*u,z=p.z+dz*u,foot={x:x+dz*1.15,z:z-dx*1.15};
        if(!free(foot,.84))continue;
        const bottom=Math.min(at(foot),at({x,z}))-.67,h=y-bottom;
        if(h<1.47)continue;
        k.withTransform({x,z,y,yaw:Math.atan2(-dz,dx)},()=>{
          k.box('granite',0,-h/2,-.39,.81,h,1.12);
          k.box('weatheredStone',0,-.26,-.43,1.01,.46,1.31);
          k.rod('darkWood',[0,-.46,-1.47],[0,-Math.min(2.16,h-.13),-.59],.2);
          k.box('boardwalk',0,-.19,-1.12,.49,.26,1.08);
        });
      }
    }
  }
  // 以实际街缘为起点给外坡开运矿道。遇道路、建筑、出城口和过陡的坡就截断。
  // 路沿顺采面分两层落岩，外侧筑渣堆，低处搭卷扬棚。均在导航面外。
  const cuts=[];
  for(const slab of layout.surfaces){
    if(slab.elevation.kind!=='flat')continue;
    for(const [i,a] of slab.outline.entries()){
      const b=slab.outline[(i+1)%slab.outline.length],width=span(a,b);
      if(width<4.2)continue;
      const code=stableCode([seed,slab.id,i]),dx=(b.x-a.x)/width,dz=(b.z-a.z)/width;
      const point=(u,v)=>({x:(a.x+b.x)*.5+dx*u+dz*v,z:(a.z+b.z)*.5+dz*u-dx*v});
      const side=code%2?1:-1,track=[];
      for(let j=0;j<22;j++){
        const v=.35+j*1.31,u=side*(j*.37+2.18*Math.sin(j*.32));
        const p=point(u,v),y=at(p);
        if(!free(p,1.46)){
          if(track.length||v>14)break;
          continue;
        }
        if(track.length&&Math.abs(track.at(-1).y-y)>2.7)break;
        track.push({...p,y,u,v});
      }
      if(track.length>=6)cuts.push({track,point,side,code});
    }
  }
  const paths=[];
  let sheds=0;
  for(const {track,point,side,code} of cuts.sort((a,b)=>b.track.length-a.track.length)){
    if(paths.some(row=>row.some(p=>track.some(q=>span(p,q)<6))))continue;
    paths.push(track);
    // 首段只接到已有墙脚或桥台外缘，不反插入保留区。
    const first=track[0];
    const toe=point(first.u,first.v-1.39);
    let prev={...toe,y:at(toe)};
    for(const [j,p] of track.entries()){
      const yaw=Math.atan2(p.x-prev.x,p.z-prev.z),len=span(prev,p);
      const h=p.y-prev.y,dist=Math.hypot(len,h),slope=-Math.atan2(h,len);
      k.withTransform({x:(prev.x+p.x)/2,y:(prev.y+p.y)*.5,z:(prev.z+p.z)/2,yaw},()=>{
        k.box('ochreCliff',0,-.29,0,2.73,.83,dist+.42,slope,0,0,0xd3a17b);
        k.box('darkWood',0,.15,0,1.81,.16,.29,slope);
        for(const t of both)k.box('iron',t*.63,.24,0,.089,.13,dist+.12,slope);
      });
      prev=p;
      if(j<2)continue;
      const sign=j%8<5?side:-side;
      const m=point(p.u+sign*(3.6+.49*Math.sin(j)),p.v);
      if(!free(m,2.24))continue;
      const y=at(m),height=1.17+.46*Math.cos(j*.87+code),spread=1+.27*Math.cos(code+j*1.9);
      k.withTransform({...m,y,yaw:yaw+.36*Math.sin(j),scale:[.91,1,spread]},()=>{
        if(j%8<5){
          k.ball('strataRock',sign*.58,-.49,.59,1.84,height*1.46,1.57,0x986252);
          for(let z=0;z<(spread>.91?2:1);z++)k.cylinder(z?'strataRock':'ochreCliff',sign*z*.46,
            height*(z*.82-.46),0,1.43-.28*z,1.96-.26*z,height+1.46,6+z,0x946051);
        }else{
          k.cylinder('basalt',0,-.29,0,.52,2.16,2.67,7,0x684846);
          for(let n=0;n<7;n++)k.ball(n%3?'basalt':'strataRock',1.29*Math.sin(n),.32+.43*Math.cos(n*3),
            1.27*Math.cos(n),.51,.83,.61,0x965e4a);
        }
      });
    }
    const end=track.at(-1);
    if(sheds<5&&free(end,3.32)){
      const prev=track.at(-2),yaw=Math.atan2(end.x-prev.x,end.z-prev.z);
      k.withTransform({...end,yaw},()=>{
        for(const t of both){
          for(const z of [-1.68,0,1.68]){
            k.box('darkWood',t*1.65,.58,z,.23,5.74,.24);
            k.rod('wood',[t*1.65,2.22,z],[t*.78,3.21,z],.12);
          }
          k.box('zincRoof',t*1.07,3.64,0,2.33,.16,4.65,0,0,-t*.29,0xb46a50);
          k.box('wood',t*1.62,1.13,0,.18,1.55,3.56);
        }
        k.box('darkWood',0,3.29,0,3.74,.25,.28);
        k.ring('brass',0,2.82,0,.46,.088);
        k.rod('iron',[.43,2.82,0],[.43,1,0],.055);
        k.box('wood',0,.65,.67,1.43,.77,1.15);
      });
      sheds++;
    }
    if(paths.length>=10)break;
  }
  // 一道相连的长脊，主崖向两端收分。让地层和崖下堆积互咬，
  // 只有留得出平顶的两处关口安望火楼。
  let towers=0;
  const ridges=[];
  // 临崖入口的缺口在秤棚两翼。先求一块从街上能看见的低台，
  // 由存档里的街轴定位；转镜或读档不移动山体。
  const entrance=layout.views?.[0];
  if(entrance&&entrance.at.y>crown-1) {
    const {angle,at:origin}=entrance,c=Math.cos(angle),s=Math.sin(angle);
    const rows=layout.lots.map(lot=>{
      const {front}=lotFrame(lot),x=front.x-origin.x,z=front.z-origin.z;
      return {u:c*x-s*z,v:-s*x-c*z,y:lot.base.y};
    });
    const score=t=>rows.filter(q=>q.u*t>2&&q.u*t<10&&q.v>=0&&q.v<12&&q.y>=crown-2).length;
    for(const side of [...both].sort((a,b)=>score(a)-score(b))) {
      for(const v of [15,18,21,24]) {
        const u=side*(7+v*.26);
        const p={x:origin.x+c*u-s*v,z:origin.z-s*u-c*v};
        if(!free(p,7.31))continue;
        ridges.push({p,w:6.3,fort:true});break;
      }
    }
  }
  // 高街对岸的矿脊须高于货台才有天际线。跨过出城路和邻区按地势留谷口，
  // 由一段错落的上层山脊和两翼低台组成。各段用实际坡脚埋深，转镜独立让视。
  if(entrance&&entrance.at.y>=crown-1) {
    const {angle,at:origin}=entrance,c=Math.cos(angle),s=Math.sin(angle);
    const occupied=[];
    for(const [i,u] of [12,-2,-16,26,-30].entries()) {
      const code=stableCode([seed,'rim',i]);
      const far=i>2,spanX=far?9.4:6.1+(code%11)*.11;
      for(const v of (far?[39,48,56]:[22,26,31,37,44,53])) {
        const p={x:origin.x+c*u-s*v,z:origin.z-s*u-c*v};
        if(!free(p,spanX+1.8)||occupied.some(o=>span(o,p)<spanX+o.w-1.2))continue;
        occupied.push({...p,w:spanX});
        const high=Math.max(at(p)+1.3,crown+(far?.6:i===1?-5.7:-3.8)-(v-29)*.22+(code>>>7)%24*.11);
        const yaw=angle+((code>>>11)%15-7)*.048;
        const patch=bed.piece('lot','escarpment/'+i,kit=>kit.withTransform({...p,y:high,yaw},()=>{
          const slope=(x,z)=>at({x:p.x+x*Math.cos(yaw)+z*Math.sin(yaw),z:p.z+z*Math.cos(yaw)-x*Math.sin(yaw)})-high;
          for(const [j,[dx,dz,drop,scale]] of [[0,0,0,.66],[-.54,.21,1.9,.44],[.53,-.11,3.2,.47],
            [.13,.51,5.5,.47],[-.44,.52,7.7,.32]].entries()){
            const x=dx*spanX,z=dz*spanX,r=spanX*scale;
            const low=Math.min(...both.flatMap(t=>both.map(b=>slope(x+t*r,z+b*r))))-2.4;
            const h=-drop-low;
            if(h<.5)continue;
            kit.withTransform({x,y:-drop,z,yaw:.16*Math.sin(j+code)},()=>{
              kit.cylinder('strataRock',0,-h/2,0,r*.76,r*1.15,h,7,0x885841);
              kit.addModel('nature.cliffFace.ledge.h12',{y:-.15,z:-.24*r,w:r*2.12,h:h+.15,d:r*1.53,lod:1,lights:false,
                remap:{moss:'ochreCliff',lichenRock:'strataRock'}});
              kit.addModel(j%2?'nature.cliffFace.convex.h12':'nature.cliffFace.ledge.h12',
                {y:-.29,z:r*.31,yaw:Math.PI,w:r*1.93,h:h+.15,d:r*1.33,lod:1,lights:false,
                  remap:{moss:'ochreCliff',lichenRock:'strataRock'}});
              kit.cylinder('ochreCliff',0,-.31,0,r*.82,r*.9,.61,8,0xa26c58);
              // 仓台以下留一道错断矿层。倾斜的岩唇越往下越宽，端部咬进肩坡。
              for(const sign of both) {
                const phase=code+j*2.39+sign;
                const reach=r*(.62+.14*Math.cos(phase));
                kit.withTransform({x:r*sign*.48,z:r*.38,yaw:sign*.58},()=>{
                  kit.ball('strataRock',0,-h*.59,0,reach,h*.57,r*.71,0x96634b);
                  for(let b=0;b<3;b++) {
                    const cut=phase+b*1.7,depth=.18+.27*b+.07*Math.sin(cut);
                    kit.withTransform({x:.17*r*Math.cos(cut),y:-h*depth,z:r*(.19+.09*b),
                      yaw:.46*Math.sin(cut),scale:[1,1,.65]},()=>{
                      const foot=reach*(.95+.17*Math.sin(cut));
                      kit.cylinder('strataRock',0,0,0,foot*.75,foot,Math.min(h*.38,1.41+b*.38),
                        6+b,0x97634c);
                    });
                  }
                });
              }
            });
          }
          if(far) return;
          // 矿道中段是起吊的木架棚。两翼分别保留双仓和小碉楼。
          if(i===1){
            kit.box('granite',0,.17,0,7,.54,3.82);
            for(const x of [-2.76,0,2.76])for(const t of both) {
              kit.box('darkWood',x,1.74,t*1.59,.26,3.39,.26);
              kit.rod('darkWood',[x,2.21,t*1.59],[x,3.55,0],.145);
              kit.rod('iron',[x,2.34,t*1.59],[x-.88,3.32,t*1.59],.092);
            }
            for(const t of both)kit.box('slateRoof',0,3.61,t*1.13,7.4,.13,2.49,t*.29);
            kit.box('weatheredStone',1.52,1.23,.05,3.26,2.41,3.33);
            kit.box('darkWood',-1.27,.87,.36,1.59,1.21,1.22);
            return;
          }
          for(const t of i===2?[1]:both) {
            const x=i===2?0:t*1.73,z=t*.64,h=i===2?6.57:t>0?2.62+(code%4)*.32:4.31;
            kit.box(t>0?'sandstone':'weatheredStone',x,h*.5-.21,z,3.43,h+.42,3.55,0,0,0,0xa07861);
            for(const d of both) {
              const bay=x+d*.82;
              kit.box('darkWood',bay,h-.96,z+1.79,.99,1.22,.16);
              for(const half of both)kit.box(d===t||i===2?'light':'slate',bay+half*.19,h-.96,z+1.89,
                .31,.83,.06,0,0,0,0xf2a557);
              kit.box('wood',bay,h-.99,z+1.97,1.01,.096,.15);
              kit.box('sandstone',bay,h-1.55,z+1.96,1.17,.16,.39);
              kit.box('darkWood',x+d*1.57,h*.5,z+1.79,.16,h,.19);
              kit.box(i===2?'zincRoof':'slateRoof',x,h+.35,z+d*.97,3.78,.16,2.25,d*.39,0,0,0x9d695f);
              kit.rod('darkWood',[x+d*1.54,h-1.02,z+1.94],[x+d*1.54,h-.1,z+2.51],.095);
            }
            kit.box('zincRoof',x,h-.03,z+2.13,3.91,.12,1.19,.31,0,0,0xad785d);
            kit.box('darkWood',x,h-.24,z+2.64,3.96,.21,.16);
            kit.box('brick',x,.31,z,3.68,.71,3.79);
            if(h>4) {
              kit.box('darkWood',x,1.19,z+1.84,1.48,2.42,.26);
              for(const d of both)kit.box('wood',x+d*.32,1.08,z+2,.59,2.13,.13);
              kit.box('zincRoof',x,2.27,z+2.29,2.27,.17,1.42,.24);
            }
            kit.box('darkWood',x,h-1.68,z+1.88,3.47,.13,.28);
            kit.box('darkWood',x,h-.13,z+1.83,3.47,.18,.23);
            if(t===1&&i===0){
              const flue=h+3.28;
              kit.cylinder('brick',x,flue/2,z-1,.39,.76,flue,8,0x874431);
              kit.cylinder('darkWood',x,flue-.25,z-1,.49,.54,.28,8);
            }
          }
        }));
        if(patch)patch.userData.staticScenery=true;
        break;
      }
    }
    // 山口后坡向上折回。裂口深浅取决于谷宽，山脚扎进当地土面，留出出城通道。
    for(let i=-4;i<=4;i++) {
      const code=stableCode([seed,'saddle',i]),u=i*8.9;
      for(const v of [47,54,62,69]) {
        const p={x:origin.x+c*u-s*v,z:origin.z-s*u-c*v};
        const r=6+(code%15)*.11;
        if(!free(p,r*1.31)||occupied.some(o=>span(o,p)<r+o.w*.87))continue;
        const high=crown+(code>>>8)%46*.14-(v-47)*.21;
        const low=Math.min(at(p),...both.flatMap(t=>both.map(b=>at({x:p.x+t*r,z:p.z+b*r}))))-3;
        if(high<=low+.6)continue;
        const height=high-low;
        k.withTransform({...p,y:high,yaw:angle+.61*Math.sin(i*2.31)},()=>{
          k.cylinder('strataRock',0,-height/2,0,r*.44,r*1.31,height,7,0x714f44);
          k.addModel('nature.cliffFace.convex.h12',{w:r*1.91,h:height+.21,d:r*1.82,z:-r*.24,lod:1,lights:false,
            remap:{moss:'ochreCliff',lichenRock:'strataRock'}});
          k.ball('strataRock',-r*.2,-height*.53,r*.27,r*.76,height*.49,r*.69,0x876054);
        });
        taken.push({...p,w:r});
        break;
      }
    }
    taken.push(...occupied);
  }
  for(const lot of layout.lots) {
    if(!lot.service||lot.base.y<crown-1)continue;
    // 从最高货场的后檐向坡下看，先在对面留一道次级山肩，不能把它排到街背后。
    const [a,b]=lot.footprint;
    const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
    const c=Math.cos(lot.yaw),s=Math.sin(lot.yaw);
    for(const d of [11,14,17]) {
      const p={x:x-d*s,z:z-d*c};
      if(free(p,8.6)) {ridges.push({p,w:7.5,fort:true});break;}
    }
  }
  for(let j=0;j<67;j++) {
    const code=stableCode([seed,'mesa',j]),a=seed%628*.01+j*2.399963;
    const r=32+(code%19);
    ridges.push({p:{x:Math.sin(a)*r,z:Math.cos(a)*r},w:6.9+(code>>>6)%37*.11});
  }
  for(const [j,{p,w,fort:near}] of ridges.entries()){
    const a=Math.atan2(p.x,p.z),code=stableCode([seed,'mesa',j]);
    if(!free(p,w+1)||taken.some(q=>span(q,p)<w+q.w*.77))continue;
    taken.push({...p,w});
    const yaw=a+Math.PI+(code%17-8)*.049;
    const peak=Math.min(at(p)+17,Math.max(at(p)+1.36,near?crown-3.75:crown-5.4+(code>>>10)%45*.13));
    const fort=(near||w>8.1)&&towers<2;
    bed.piece('lot','tableland/'+j,kit=>kit.withTransform({...p,y:peak,yaw},()=>{
      const c=Math.cos(yaw),s=Math.sin(yaw);
      for(let i=0;i<9;i++){
        const t=stableCode([code,i]),u=i*2.39996,v=i?Math.sqrt(i/8):0;
        const x=Math.cos(u)*w*v,z=Math.sin(u)*w*.53*v;
        const center={x:p.x+c*x+s*z,z:p.z-s*x+c*z};
        const size=w*(i?.34+(t%14)*.014:.67);
        if(!free(center,size*1.31))continue;
        const bottom=Math.min(at(center),...both.flatMap(dx=>both.map(dz=>
          at({x:center.x+dx*size,z:center.z+dz*size}))))-peak-2;
        const top=i?-v*(2.41+(t%61)*.132):0,h=top-bottom;
        if(h<.4)continue;
        kit.withTransform({x,z,y:top,yaw:Math.sin(u)*.46},()=>{
          const remap={strataRock:'strataRock',moss:'ochreCliff',lichenRock:'ochreCliff'};
          const face=t%2?'nature.cliffFace.ledge.h12':'nature.cliffFace.convex.h12';
          kit.cylinder('strataRock',0,-h*.51,0,size*.62,size*1.19,h,7,0xa3745d);
          kit.addModel(face,{w:size*1.82,h:h+.35,d:size*1.33,z:-size*.13,lod:1,lights:false,remap});
          kit.addModel(face,{w:size*1.94,h:h+.35,d:size*1.16,z:size*.24,y:-.16,yaw:Math.PI,lod:1,lights:false,remap});
        });
      }
      if(!fort)return;
      const height=towers++?3.51:4.93;
      kit.box('sandstone',0,height/2,0,4.45,height,3.94,0,0,0,0xc7926f);
      for(const t of both){
        kit.box('darkWood',t*1.72,height*.52,2,.21,height,.18);
        if(towers===1)kit.box('slateRoof',t*1.21,height+.57,0,2.87,.24,4.61,0,0,-t*.41);
        else for(let i=-2;i<=2;i++)kit.box('sandstone',i*.91,height+.27,t*1.71,.55,.56,.5,0,0,0,0xc7926f);
        kit.box('darkWood',t*.91,height-.81,2,.65,1.09,.18);
        kit.box(code%2?'light':'slate',t*.91,height-.81,2.11,.42,.81,.095);
        kit.box('granite',t*2.54,.73,0,.49,1.44,4.64);
      }
      for(let j=-2;j<=2;j++) {
        kit.box('sandstone',j*.92,.5,2.37,.93,1,.55,0,0,0,0x9b6656);
        kit.box('granite',j*.92,1.17,2.37,.5,.37,.57);
      }
    }));
    if(taken.length>=5)break;
  }
}

// 街坊的工人是场景内的原画像素剪影。帽子、衣身、手上工作和步态分别着色，
// 不占居民日程和交互挂点。沿用城市批次的释放时机，所有视角都只见正面。
const aprons=[0xd86347,0x5aa09b,0xb479a7,0xe2a447,0x80a760,0x638ac3,0xbf4951,0xeb884b];
const workHats=[
  ['    ######','   #HHHHhh#','  #HHhhhhhH#','  #hHHhhhHH#',' ##wwwwwwww##',' #hhhhhhhhhh#'],
  ['    #####','  ##ggggg##',' #ggwwggggg#','#gggggggGGGG#','#GGGGGGGGGGG#','  #hhhhhhhhh#'],
  ['      ####','   ###cccc##','  #ccCCccccc#','  #ccccccccC#',' ##CCCCCe####',' #hhhHHhhhhhh#'],
  ['    #######','  ##HHHHhHH#',' #hhHhhHhhH#',' #hHhhhhhhh#',' #hhhHHhhHhh#','  #hhHHhhhhh#'],
  ['    ##gg##','   #ggGGGg#','  #wccCCccw#',' #wcCCcgcCCc#',' #ChhhhhhCCc##',' #hhhHHhh#####'],
  ['   ##cc##','  #ccCcCc###',' #cCccwccwc##',' #CcCccCccCCc#','  #IIIIIIIIII#','  #hhHHhhhhh#'],
  ['    #####','   #wIIww#','  #wwIIwww#','  #wwIIwwww#',' ##HHhhhHHh#',' #hhhhhHHhhh#'],
  ['       ##','      #Ig#','    ##GGGG##','  ##GGgggggG##',' #Ggggwwwggggg#','##GGGGGGGGGGGG##']
];
const workArms={
  pick:[5,4,['           #####','          #mmmmm##','         #mm#B#mmm#','        #m# #B# ##m#','        ## #B#    ##','           #B#','          #B#','         #B#','        #ff#','       #wf#','    ###cw#','   #ccCcB#','  #cCC#ff#','  ## #wf#','    #B#','    ##']],
  quill:[5,8,['             ###','            #wI#','           #wI#','           #I#','     #### #B#','    #wwww#ff#','   #wBBBBwfs#','  #cwggwwgw#','  #ccwffff#','   #C#####']],
  tongs:[5,10,['             ##','      #     #m#','     #m#   #m#','    #ffm###m#','  ##wff##mm#','  #ccw##m#mm#','  #Ccc#ff#e#mm#','   #CCwf#eEe#mm#','    ### #EEEe##','        #eeE##','         ###']],
  sieve:[5,10,['      ###','    ##wI#','   #cwww#','  #cCfff##gg#',' #cC#giglglgg##',' #CC#BggigiigB#','  ###sBBBBBBBs#','     #ffffff##','      ######']],
  pour:[5,8,['       ####','      #mmgG#','      #GgGc#','       #cc#','     ##cllc##','    #fflllllc#','  ##wfs#lclcI#',' #ccc# #GGGG#','  #CC##fffs#','   #Cwfff##','    #####']],
  sprig:[4,8,['         ## ##','        #ll#l#','        #lLll###','      ###LLL#lll#','     #lLl#l#Lll#','     ##l#ILl###','      ##lfL#','    ##wfBB#','   #ccwfB#','  #cC#ff#','   ####B#','       #']],
  shovel:[4,10,['     ###','    #mBm#','    #IBI#','    #sss#','  ##cffB#','  #ccC##B#','  #Cc##wff#','   #ccwffB#','    #####B#','          #B#','          #B#','          #m###','         #Immm#','         #IImmm#','          #IImm#','           ####']],
  hammer:[5,7,['           ######','           #mmmm#','          ##ggmm#','          #B####','         #B#','       ##B#','      #ff#','    ##ff#','  ##cwB#',' #cccw#','  #CC#']],
  pull:[5,10,['         #g#','         #g#','       ##ff#','      #wff##','     #cw#g#','   ##cc##g#',' ##cCC#ffg#',' #cwfffs#g#','  #ff## #g#','   ##   #g#','        #g#']],
  read:[6,11,['           ###','     ##  ##ww#','    #ww##wwgw#','    #wwwwwwww#','    #wwgwwgw#','  ##fswwwww#',' #ccwfg##ff#',' #cccC####','  #CC#']],
  rake:[5,11,['  ##','  #B#','  #sB#',' #wffB#',' #ccw#B#','  #cc##B###','   #C##wff#','      #fsB#','       ###B#','          #B#','           #B#','            #B#','             #B#','              #B#','              #mm##','             #mmmmm#','             #######']],
  carry:[4,10,['        ######','       #gggggB#','       #BiggiB#','       #BgiigB#','     ##ggiggiB#','    #ffBiiiiBB#','   #wwffffffff#','  #ccw#g##BB##','  #ccc###','   ###']],
  coil:[5,11,['         #####','       ##GGggg##','      #gG#####gG#','      #g#Gggg#gG#','    ##fg#g##g#gG#','   #wffg#g##g#gG#','  #ccw#g#Gggg#gG#','  #CCC#gG#####GG#','   ##  ##gGGgg##','        #g####','        ##']],
  sort:[5,11,['          ###','         #gGg#','        #gGGG#','       #wgggg#','      ##ff###','    ##ccw#','  ##ccCCC#','  #CC##ff#','   ##  ##']]
};
function workerArt(ctx,j,hand) {
  if(!ctx.motion||!ctx.lod)return;
  const {role,at,flip,pose}=hand;
  const salt=stableCode([j.owner,j.job,role,'coat']);
  const mine=['L05','L13','L15'].includes(j.form),cold=j.form==='L11';
  const h=role===0&&mine?4:role===0&&cold?5:role===1&&['L04','L09','L14'].includes(j.form)?7:
    (Math.floor(j.phase/13)+role*3)%workHats.length;
  const coat=[0xd64f55,0x4098a1,0x9269b8,0x4f77bb,0x619847,0xc7835d,0x992658,0x6cb9a1][(j.dye+role*3+(j.phase>>>8))%8];
  const hair=[0x613326,0x352940,0x874a32,0xb98f62,0xb1a3a4][salt%5];
  const scarf=[0xd55e3c,0xf1ae43,0xa4c6d8,0x87b165,0xdd8b77][(salt>>>6)%5];
  const gloves=mine?0xcaa27e:cold?0x97b4ca:0xffddad;
  const pale=[0xf3d0a9,0xbbd7d4,0xb6b4db,0xaba0be,0xbdd397,0xeab989,0xdab0b0,0xe0dcc0][(salt>>>11)%8];
  const colors={'#':0x21192a,h:hair,H:0xe4ac78,f:0xffd6ac,s:0xd68359,B:0x523731,
    g:pose==='coil'||h===7?0xe4b870:scarf,G:h===7?0xa37240:0x754647,
    w:pale,I:0x7a8089,m:0xc9dbe3,e:0xf16a3e,E:0xffd96c,l:0x8bb676,L:0x37654c,
    b:0x353452,c:coat,C:(coat&0xfefefe)>>>1,i:0xb96741,a:gloves};
  const base=[...workHats[h],
    '  #hhfhfffff#','  #hhff#fff##','  #hfffsfffss#','  #hhsfsfff##','   #hsssss#',
    '  ##CCgegg#',' #ccCcwggw#',' #ccCggwww##',' #CcCggwwww#',' #CcCggwwww#',
    ' #Ccw#bbbbg#',' #wsf#BBggB#','  #ss#cwwwc#','   #ccwwwwc#','  #Cccwwwcc#',
    '  #CCcwwwcC#','  ###bb##bb#','    #bb##bb#','   #gG# #gG#','   #BB# #BB##','  #BBB# #BBB#','  ##### #####'];
  // 三种衣摆和两种站姿，画到手上的家伙由工序决定。作业时躬身，搬货时跨步。
  if(h===4)base.splice(6,5,' #hhsffffwff#','  #hsfff#ff##','  #hsffsfffss#','  #hhhssff#h#','   #hhhhhhh#');
  if(h===5||h===7)base.splice(6,5,' #Chhhffwfff#',' #Chhff#fff##',' #chfffsfffss#','  #hhsfsfff##','  #Chssssss#');
  if(cold)base.splice(11,5,' #IIwwwwwwI#','#wIgwwwwIggw#','#ccCggggCCcc#','#CcCcgCccccc#',' #CcCcgCcccc#');
  else if(mine)base.splice(11,5,'  #wCccgCcc#',' #wCccgCCcc#',' #CccgCCCCc##',' #CcgCCggCcc#',' #CgCCCCCCc#');
  if((salt>>>5)%3===1)base.splice(18,4,'  #aa#ccggc#','  #ccccCCcc#',' #CccCCCCccc#',' #cccccccccc#');
  if(['pick','pull','hammer','shovel','rake'].includes(pose)){
    base.splice(22,6,'  ##bbb##bb#','  #bbb# #bbb#','  #BB#   #BB#',' #BBB#   #BB##',' #BBB#  #BBBB#',' #####  ######');
  }
  const bent=['rake','hammer','sieve','pick','quill'].includes(pose);
  const rows=base.map((line,y)=>Array.from((bent&&y<12?'    ':bent&&y<16?'   ':'  ')+line));
  const [u,v,paint]=workArms[pose];
  paint.forEach((line,y)=>Array.from(line).forEach((ink,x)=>{
    if(ink!==' ') rows[y+v][u+x]=ink==='f'?'a':ink;
  }));
  const size=((bent?.84:role===0?.94:.9)+(salt%4)*.012)/rows.length;
  const mist=ctx.timeOfDay==='night'||ctx.timeOfDay==='eternal';
  ctx.motion({id:j.owner+'/hand/'+role,pivot:[at.x,at.y+.065,at.z],draw:q=>{
    for(const [r,row] of rows.entries()){
      const line=Array.from(row,ch=>ch??' ').join('');
      for(const {index,[0]:part} of line.matchAll(/([^ ])\1*/g))
        q.box('marble',(index+part.length*.5-9)*size*flip,(rows.length-r-.5)*size,0,
          part.length*size,size,.006,0,0,0,colors[part[0]]);
    }
  },update(node,seconds){
    if(!node.userData.crew){
      node.userData.crew=true;
      // 同一组人会分站街道两侧，不能把对面搬运工的包围盒算进屋身，
      // 否则整幢作坊会在玩家穿街时一起消失。仍随本街区的加载、释放与移动。
      const holder=new T.Group();
      holder.userData.cutKind='fixture';
      holder.name=node.name+'/stand';
      const surface=j.rim.find(o=>span(at,o.at)<o.w/2)?.surface;
      if(surface)holder.userData.bridgeSupport=surface;
      node.parent.parent.add(holder);
      holder.add(node);
      node.traverse(mesh=>{
        if(!mesh.isMesh)return;
        mesh.castShadow=mesh.receiveShadow=false;
        mesh.userData.noPick=true;
        const dye=new T.MeshBasicMaterial({vertexColors:!mesh.isInstancedMesh,color:mist?0x665764:0x867e80});
        mesh.material=dye;
        mesh.geometry.addEventListener('dispose',()=>dye.dispose());
        mesh.onBeforeRender=(_renderer,_scene,camera)=>{
          const v=camera.matrixWorld.elements,b=node.parent.matrixWorld.elements;
          node.rotation.y=Math.atan2(v[8],v[10])-Math.atan2(b[8],b[10]);
          node.updateMatrixWorld(true);
        };
      });
    }
    const effort=['hammer','rake','pull','pick','shovel','sieve'].includes(pose);
    const t=Math.sin(seconds*((effort?3.3:1.78)+salt%6*.103)+role*1.7);
    node.rotation.z=-flip*(effort?.055*(1+t):.018*t);
    node.scale.y=1+t*(effort?.022:.008);
  }});
}

// 开间尺寸先按 6×5 m 推敲，最终收进原来的无门产权地，不改变两端街墙的拼接点。
// 角楼、挑仓、锯顶和弧券有自己的支脚、山花与采光面。收货口开在实际转角一侧。
function streetWorkshop(k,ctx,frame,plan,j) {
  const {w,d}=frame,{foot,trim,roof,wall,upper,accent}=plan;
  const {shape,front,side:a,form,job,phase}=j,rich=ctx.lod===2;
  const wet=ctx.districtLayout.terrain.basin!==null;
  const snow=form==='L11',mine=form==='L13'||form==='L15';
  const fire=form==='L05'||['stove','kiln','thaw'].includes(job)||job==='potions'&&shape!=='court';
  const orchard=form==='L09'||form==='L04',press=form==='L06';
  const cloth=aprons[j.dye],deck=wet?'boardwalk':form==='L09'?'cedarWood':foot;
  const box=(m,x,y,z,w,h,d,color)=>k.box(m,x,y,z,w,h,d,0,0,0,color);
  const beam=(p,q,r=.068,m=trim)=>k.rod(m,p,q,r);
  const ledge=(x,z,w,d,y)=>{
    box(trim,x,y-.17,z,w,.3,d);
    box(deck,x,y,z,w+.09,.08,d+.09);
    for(const dir of both){
      const u=x+dir*(w*.5-.13),v=z+d*.5-.12;
      box(trim,u,y*.5,v,.2,y,.19);
      box(foot,u,.23,v,.33,.46,.32);
      beam([u,y-.96,v],[u-dir*.71,y-.24,v]);
    }
  };
  function rail(x,z,len,y,turn=0){
    k.withTransform({x,y,z,yaw:turn},()=>{
      const n=Math.ceil(len/.58);
      for(let i=0;i<=n;i++)box(trim,(i/n-.5)*len,.4,0,.086,.8,.092);
      for(const h of [.26,.8])box(h===.8?accent:trim,0,h,0,len+.13,.078,.1);
    });
  }
  function pane(x,y,z,w,h,n=3){
    const high=y>2.38,flank=high&&((phase+x*7)|0)%3===1;
    const hue=fire?0xffad66:press?0xffdeb1:mine?0xffb46b:0xffcf8a;
    const attic=w<.63&&h<.55;
    box(trim,x,y,z,w+.21,h+.2,.09);
    const dark=press&&high&&(attic||x*a<0);
    box(dark?'slate':attic&&mine?'copperPatina':flank||press&&high?plan.glazing:'light',x,y,z+.061,w,h,.06,hue);
    if(press&&w>1.29){
      // 晾书房的百叶下半扇关着，窗光从上半格透出来。
      for(let i=0;i<n;i++){
        const u=x+((i+.5)/n-.5)*w;
        const shut=(i+phase)%3===1;
        box(shut?trim:'paper',u,y-h*.29,z+.1,w/n-.043,h*.415,.056);
        if(shut)for(let m=0;m<3;m++)k.box('cedarWood',u,y-h*(.16+.12*m),z+.151,w/n-.073,.081,.075,-.32);
      }
    }
    for(let i=1;i<n;i++)box(trim,x+(i/n-.5)*w,y,z+.11,.054,h,.055);
    if(!high&&w>1.35&&h>.93&&(front==='vault'||front==='parapet')){
      for(const t of both)beam([x-w*.44,y+t*h*.468,z+.122],[x+w*.44,y-t*h*.468,z+.122],.041,trim);
    }else if(mine&&h>.88){
      // 上悬的通风百叶遮住下沿，矿铺屋脊的小窗仅留一根竖梃。
      box('iron',x,y+h*.17,z+.132,w,.063,.084);
      for(let i=0;i<3;i++)k.box(trim,x,y-h*.44+i*.078,z+.157,w+.08,.088,.096,-.32);
      k.box(roof,x,y+h*.5+.11,z+.148,w+.29,.099,.417,.249);
    }else if((press||front==='tower')&&h>.72){
      for(const t of both)box(trim,x,y+t*h*.251,z+.12,w,.056,.052);
    }else if(!attic)box(trim,x,y+h*.112,z+.12,w,.061,.052);
    box(accent,x,y-h/2-.08,z+.08,w+.32,.12,.29);
    if(rich){
      for(const s of both)box(trim,x+s*(w*.5+.165),y,z+.09,.128,h+.21,.186);
    }
  }
  function gable(x,y,z,w,d,h){
    const m=snow?'snowRoof':roof;
    for(const s of both){
      k.box(m,x+s*w*.25,y+h*.5,z,Math.hypot(w/2,h)+.31,.18,d+.47,0,0,-s*Math.atan2(h,w/2));
      for(const t of both)beam([x,y+h,z+t*(d/2+.2)],[x+s*w/2,y,z+t*(d/2+.2)],.088,trim);
      box(trim,x+w*.5*s,y-.06,z,.18,.17,d+.48);
    }
    const n=Math.ceil(w/.32);
    for(let i=0;i<n;i++){
      const u=(i+.5)/n-.5,high=h*(1-Math.abs(2*u));
      box(upper,x+u*w,y+high*.5,z,w/n+.015,high,d);
    }
    beam([x,y+h+.04,z+d/2+.38],[x,y+h+.04,z-d/2-.38],.11);
    if(h>1.18)pane(x,y+h*.34,z+d*.5,.59,.44,2);
  }
  function house(x,z,w,d,h){
    const face=z+d/2;
    box(wall,x,h/2,z,w,h,d);
    box(foot,x,.31,z,w+.08,.6,d+.08);
    for(const s of both)box(trim,x+s*(w/2-.07),h/2,face,.16,h,.242);
    box(trim,x,h-.09,face,w+.17,.24,.24);
    if(front==='parapet'){
      box(foot,x,h,z,w+.32,.21,d+.32);
      for(let i=0;i<5;i++)box(accent,x+(i-2)*w*.21,h+.35,face,w*.122,.51,.28);
      k.addModel('street.barrelStack.t2',{x:x-w*.18,y:h+.09,z,scale:.67});
    }else if(front==='hip'||front==='tower'){
      k.add('hipRoof',{x,y:h,z,w:w+.16,d:d+.19,h:front==='tower'?2.3:1.6,mat:snow?'snowRoof':roof,trim});
      if(front==='tower'){
        box(trim,x,h+.95,z,.11,4.91,.11);
        box('velvet',x+a*.48,h+3.02,z,1,.63,.055,cloth);
      }
    }else if(front==='clerestory'||front==='shed'){
      const n=front==='shed'?1:2;
      for(let i=0;i<n;i++){
        const x0=x-w*.5+w/n*(i+.5),rise=n===1?.71:1.14;
        const high=x0+w*.5/n;
        k.box(roof,x0,h+rise*.5,z,Math.hypot(w/n,rise)+.23,.2,d+.4,0,0,Math.atan2(rise,w/n));
        box(trim,high,h+rise*.5,z,.16,rise,d);
        beam([x0-w*.5/n,h,face],[high,h+rise,face],.096);
        if(n===2){
          box(upper,high-.46,h+.32,face-.076,.874,.607,.14);
          pane(high-.38,h+.313,face,.434,.29,2);
        }
      }
    }else if(front==='vault'&&job==='cable'){
      // 缆绳作坊靠河的一片长斜檐与卷网库的半圆券错开。
      k.box('copperPatina',x,h+.497,z,Math.hypot(w,1.11)+.43,.219,d+.51,0,0,-Math.atan2(1.11,w));
      box(trim,x-w*.48,h+.491,z,.139,1.1,d);
      beam([x-w*.5,h+1.036,face],[x+w*.5,h-.041,face],.083);
      for(let i=0;i<4;i++)box(trim,x-w*(.41-i*.214),h+.419-.107*i,face,.112,.86-i*.208,.098);
    }else if(front==='vault'){
      for(let i=0;i<11;i++){
        const t=(i-5)*.25;
        k.box(roof,x+Math.sin(t)*w*.5,h+Math.cos(t)*w*.5-.42,z,w*.144,.17,d+.44,0,0,-t);
        box(upper,x+Math.sin(t)*w*.475,h+Math.cos(t)*w*.218,z,w*.132,Math.cos(t)*w*.436,d);
      }
      k.ring('brass',x,h+.42,face+.116,.43,.059);
      for(const q of both)beam([x-.27,h+.42+.27*q,face+.12],[x+.27,h+.42-.27*q,face+.12],.034);
    }else gable(x,h,z,w,d,front==='gable'?1.9:1.18);
    if(h>3.6){
      box(upper,x,h-1.13,face+.09,w-.14,1.91,.11);
      box(trim,x,h-2.13,face,w+.09,.16,.42);
      const bays=w>3?2:1;
      for(let i=0;i<bays;i++)pane(x+((i+.5)/bays-.5)*w,h-1.12,face+.19,w*.59/bays,1.06,2);
      if(front==='balcony'||front==='loft'||front==='bay'){
        const p=front==='bay'?.94:.59;
        box(trim,x,h-2.02,face+p/2,w+.16,.2,p+.3);
        for(const s of both){
          const u=x+s*(w/2-.24);
          beam([u,h-2.83,face],[u,h-2.06,face+p],.079);
        }
        if(front==='bay'){
          box(upper,x,h-1.16,face+p*.5,w*.67,1.71,p);
          pane(x,h-1.17,face+p,w*.59,1.21,4);
          k.box(roof,x,h-.19,face+p*.5,w*.8,.19,p+.39,.21);
        }else rail(x,face+p,w-.23,h-1.93);
      }
    }
    if(orchard&&w>3.35&&shape!=='court'){
      // 温床是分扇的低玻璃棚，藤蔓随挑架攀升。药铺保留零售窗和柜门。
      const len=w*.74;
      box(trim,x,.69,face+.146,len,.738,.33);
      for(let i=-2;i<=2;i++){
        const u=x+len*i/5;
        box(i===0||i===1?'light':'copperPatina',u,1.617,face+.22,len/5-.074,1.13,.08);
        k.box(i%2?'copperPatina':'daylight',u,2.354,face+.214,len/5-.044,.079,.814,.497);
        if(i!==2)box(trim,u+len/10,1.643,face+.248,.068,1.36,.078);
      }
      box('bamboo',x,1.08,face+.383,len+.046,.104,.383);
      for(let n=0;n<7;n++){
        const dx=(n-3)*len*.121,y=1.176+.114*Math.sin(n);
        k.ball('leaf',x+dx,y,face+.427,.241,.174,.173,n%3?0xb0c36e:0x799c5a);
        if(n%3===1)k.ball('velvet',x+dx,y+.14,face+.48,.077,.092,.061,0xf28663);
      }
    }else if(w>3.35&&(mine||front==='vault'||press&&shape==='court')){
      // 深檐内的发货口留出暗面，侧边的高窗把光落到柜面和称量架上。
      const len=w*.535,x0=x-a*w*.154;
      box(trim,x0,1.284,face+.053,len+.21,2.43,.19);
      box('obsidian',x0,1.317,face+.167,len,2.213,.076);
      pane(x0,2.036,face+.233,len*.88,.501,4);
      box('wood',x0,.784,face+.383,len+.34,.17,.673);
      for(const t of both){
        box(trim,x0+t*len*.391,.466,face+.33,.149,.914,.148);
        consignment(k,j,x0+t*len*.26,.872,face+.42,.639,t);
      }
      pane(x+a*w*.273,1.58,face+.057,w*.161,1.36,2);
    }else if(w>3.35){
      box(trim,x+a*w*.27,1.21,face,1.16,2.42,.17);
      box('obsidian',x+a*w*.27,1.13,face+.09,.96,2.25,.09);
      pane(x-a*w*.18,1.61,face+.056,w*.37,1.14);
    }else pane(x,1.52,face+.06,Math.min(1.4,w*.56),1.27,2);
    if(rich&&d>1.42&&h>2.65){
      const x0=x-a*w*.5;
      for(const t of both){
        const z0=z+t*d*.232;
        box(trim,x0,1.486,z0,.143,1.38,d*.321);
        box(t>0?'light':upper,x0-a*.088,1.486,z0,.063,1.142,d*.264);
        box(trim,x0-a*.143,1.486,z0,.075,.077,d*.31);
        if(d>2.4)box(trim,x0-a*.141,1.486,z0,.071,1.19,.063);
      }
    }
  }
  const loft=['tower','loft','bay','balcony'].includes(front);
  const height=front==='tower'?5.87:loft?5.09:front==='shed'?2.87:3.29;
  const zLamp=['porch','kink','court','fork','cove','slot'].includes(shape)?-.15:-.56;
  k.withTransform({scale:[w/6,1,d/5]},()=>{
    box(deck,0,.02,-2.5,5.97,.086,4.99);
    if(shape==='porch'){
      house(0,-3.91,5.89,2.16,height);
      ledge(0,-1.66,5.78,2.94,3.67);
      k.add('arch',{x:0,y:0,z:-.32,w:5.66,h:3.59,d:.52,mat:foot,trim:accent});
      rail(0,-.14,5.55,3.72);
      for(const s of both)k.add('crates',{x:s*1.94,y:3.73,z:-1.21,scale:.71,lights:false});
    }else if(shape==='kink'){
      house(a*1.74,-3.01,2.43,3.87,Math.max(4.5,height));
      house(-a*1.22,-4.07,3.41,1.81,3);
      k.add('straightStair',{x:-a*2.26,y:.06,z:-1.88,yaw:Math.PI,w:1.17,h:1.28,d:2.92,steps:6,mat:foot,trim});
      box(deck,-a*.36,1.24,-2.93,3,.24,.58);
    }else if(shape==='fold'){
      house(a*1.04,-3.83,3.78,2.28,Math.max(4.9,height));
      k.add('switchbackStair',{x:-a*1.91,z:-2.47,w:2.09,d:4.54,h:2.85,mat:deck,trim});
      ledge(a*.32,-2.67,2.46,1.07,2.86);
      rail(a*.32,-2.08,2.22,2.9);
    }else if(shape==='court'){
      house(0,-4.02,5.91,1.89,height);
      for(const s of both){
        const end=s===a?-.13:-1.24,len=end+3.18,h=s===a?2.67:1.46;
        box(s===a?wall:foot,s*2.54,h*.5,end-len/2,.84,h,len);
        k.box(roof,s*2.54,h+.13,end-len/2,1.1,.21,len+.29,.11);
        for(const z of [end,-2.9])box(trim,s*2.54,h*.5,z,.96,h,.13);
        if(s===a)pane(s*2.54,1.58,end+.07,.48,.97,2);
      }
    }else if(shape==='stoop'){
      house(-a*.85,-3.94,4.17,2.05,height+.48);
      // 弧阶的边线从街口转向侧楼，高度按踏步累加。
      for(let i=0;i<8;i++){
        const t=i*.196,h=.18*(i+1),x=a*(1.01+1.42*Math.cos(t)),z=-.58-1.67*Math.sin(t);
        k.box(foot,x,h*.5,z,1.12,h,.47,0,a*t);
        k.box(accent,x,h+.035,z,1.18,.079,.48,0,a*t);
        if(i%2===0)box(trim,x+.5*a*Math.cos(t),h+.32,z-.5*Math.sin(t),.1,.65,.1);
      }
      box(deck,a*1.21,.72,-2.94,1.86,1.44,1.17);
      box(foot,a*2.21,.84,-3.9,1.37,1.68,2.16);
    }else if(shape==='rake'){
      house(-a*.91,-3.81,4.03,2.28,height);
      ledge(a*1.99,-4.14,1.85,1.64,1.35);
      for(let i=0;i<10;i++){
        const z=-.23-i*.322,y=.113+i*.134,x=a*(2.38-i*.068);
        k.box('wood',x,y,z,1.11,.132,.378,.392,.21*a);
        for(const t of both)box(trim,x+t*.46,y*.5,z,.1,y,.22);
      }
      for(const t of both)beam([a*2.4+t*.5,.3,-.15],[a*1.71+t*.5,1.57,-3.4],.063);
      box('wood',a*1.79,1.72,-4.04,1.08,.72,1.06);
    }else if(shape==='slot'){
      house(0,-4.14,5.92,1.66,height);
      box('basalt',a*1.96,.19,-1.66,1.37,.32,3.28);
      box(wet?'water':fire?'copper':'slate',a*1.96,.36,-1.66,1.12,.04,3.28);
      for(const t of both)box(foot,a*1.96+t*.64,.3,-1.63,.21,.57,3.25);
      for(let i=0;i<8;i++)box('wood',a*(.86+.32*i),.63+.196*Math.sin(i*.45),-1.93,.3,.12,1.14);
      box(foot,-a*2.62,.61,-1.67,.57,1.22,3.2);
      rail(-a*2.62,-1.7,2.74,1.22,Math.PI/2);
    }else{
      const cove=shape==='cove';
      house(-a*.77,-4.01,4.31,1.93,height);
      for(const s of both){
        const z=s===a?-.28:cove?-.99:-1.77,h=s===a?1.17:.59;
        const len=z+3.46;
        ledge(s*2.29,z-len/2,1.27,len,h);
        if(cove)for(let i=0;i<4;i++){
          const y=h+.12+i*.088;
          k.ring('thatch',s*2.29,y,z-.65,.33,.055,Math.PI/2);
        }else rail(s*2.77,z-len/2,len,h+.06,Math.PI/2);
        if(s===a){
          for(let i=0;i<4;i++)box(trim,s*2.27,h*(i+.5)/4,z-.21-i*.31,1.18,.14,.33);
          box(trim,s*2.72,1.86,z,.24,3.71,.25);
          beam([s*2.72,3.61,z],[s*.46,3.18,z-.38],.106);
          beam([s*2.72,2.46,z],[s*1.65,3.4,z-.19],.084);
        }
      }
    }
    // 牌布和灯同挂一根挑梁，避免入口中央再立一支路灯。
    const pole=a*2.47;
    box(trim,pole,1.58,zLamp,.16,3.15,.16);
    box(foot,pole,.27,zLamp,.29,.52,.31);
    box(trim,pole-a*.47,3.01,zLamp,1.37,.155,.18);
    beam([pole,2.49,zLamp],[pole-a*.54,3,zLamp]);
    if(mine||snow||form==='L05'){
      box('iron',a*1.48,2.562,zLamp,.51,.787,.47);
      box('light',a*1.48,2.55,zLamp,.54,.569,.489,0xffbd76);
      for(const t of both)box('iron',a*1.48+t*.191,2.55,zLamp+.25,.059,.642,.052);
      k.cylinder('rivetSteel',a*1.48,2.93,zLamp,.117,.48,.212,6);
    }else k.add('lantern',{x:a*1.48,y:2.94,z:zLamp,scale:.88,lights:false});
    if(form==='L07'&&job==='cable'&&!j.rim.length&&!j.bank){
      k.withTransform({x:a*1.525,z:-.509,y:.074,yaw:a*.189,scale:.757},()=>finishingBench(k,j,ctx.lod));
    }
    if(press){
      // 路侧熬胶炉。炉箅、铜锅与外挑照明共用一根檐架。
      const x=-a*1.96;
      box(foot,x,.412,-.688,.824,.82,.92);
      box('iron',x,.871,-.688,.888,.111,.931);
      box('light',x,.433,-.22,.521,.388,.057,0xff8141);
      for(let i=-1;i<=1;i++)box('iron',x+.133*i,.433,-.168,.047,.417,.074);
      k.cylinder('copper',x,1.119,-.688,.374,.273,.396,10);
      k.ring('brass',x,1.321,-.688,.357,.048,Math.PI/2);
      beam([x,1.323,-.688],[x+.304*a,1.847,-.824],.047,'wood');
      box(trim,x-a*.43,1.463,-.682,.117,2.88,.142);
      box(trim,x-a*.43,2.861,-.07,.13,.14,1.529);
      beam([x-a*.43,2.21,-.682],[x-a*.43,2.813,.057]);
      k.add('lantern',{x:x-a*.43,y:2.81,z:.468,scale:.696,lights:false});
    }
    box('velvet',pole+a*.22,2.28,zLamp,.48,1.13,.069,cloth);
    for(const h of [1.79,2.73])box('parchment',pole+a*.22,h,zLamp+.048,.48,.051,.04);
    box('brass',pole+a*.22,2.26,zLamp+.06,.24,.24,.039);
    if(orchard&&shape==='court'){
      // 树下择果与吊挂的药瓶形成两个标高，树盆确实落在自家侧院。
      const u=-a*1.812;
      k.cylinder('darkWood',u,.284,-1.796,.626,.573,.559,9);
      k.ring('brass',u,.433,-1.796,.631,.041,Math.PI/2);
      k.addModel('nature.tree.oak',{x:u,y:.413,z:-1.796,w:2.856,h:4.514,d:2.362,lod:1});
      for(let i=-2;i<3;i++){
        const z=-1.16+i*.143,x=u+i*.399;
        k.ball('leaf',x,2.684+.131*i,z,.499,.407,.433,i%2?0x739a57:0x8bae56);
        for(const t of both)k.ball('velvet',x+t*.206,2.454+.131*i,z+.273,.103,.119,.103,i%2?0xde5b37:0xfab85b);
      }
    }else if(rich)consignment(k,j,-a*1.14,.075,-2.48,.87,3);
  });
  const station=shape==='slot'?-.52*a:shape==='rake'||shape==='stoop'?-.31*a:shape==='fold'?.39*a:0;
  const yaw=(shape==='kink'?.37:shape==='porch'?0:shape==='stoop'?-.25:.17)*a;
  const z=-Math.min(d*.32,1.23);
  k.withTransform({x:station*w/6,y:.075,z,yaw,scale:[Math.min(1,w/5.45),1,Math.min(1,d/4)]},
    ()=>tradeMachine(k,j,rich));
  for(const hand of j.hands)workerArt(ctx,j,hand);
  ctx.addLight?.({kind:'door',id:j.owner+'/taskLight',position:[a*1.48*w/6,2.57,zLamp*d/5+.11],
    surface:j.court.surface,main:true,drop:2.57});
  if(fire)ctx.addLight?.({kind:'door',id:j.owner+'/fire',position:[station*w/6,1.17,z+.57],
    surface:j.court.surface,drop:1.17,color:0xff9d54});
  else if(press){
    ctx.addLight?.({kind:'fire',id:j.owner+'/glue',position:[-a*1.96*w/6,.61,.19],
      surface:j.court.surface,drop:1.04,color:0xff9a4e});
    ctx.addLight?.({kind:'door',id:j.owner+'/awning',position:[-a*2.39*w/6,2.5,d*.094+.15],
      surface:j.court.surface,main:true,drop:2.5,color:0xffbc73});
  }else if(mine||snow)ctx.addLight?.({kind:'door',id:j.owner+'/counter',position:[-a*w*.15,1.95,-d*.405],
    surface:j.court.surface,drop:1.95,color:0xffc589});
}

// 大机具、作业案与手边的半成品在相同的局部坐标里装配。
// 转运点和仓内共用货类，卸车后装进同一种箱、篓或矿斗。
function consignment(k,j,x,y,z,size=1,variation=0){
  const {form,job}=j,n=(j.phase+variation)%5;
  const mine=form==='L13'||form==='L15',quay=['L03','L08','L10','L12'].includes(form);
  k.withTransform({x,y,z,scale:size,yaw:(n-2)*.14},()=>{
    if(form==='L06'||job==='paper'){
      for(let i=0;i<4;i++){
        const v=i*.122;
        k.box('velvet',0,v+.055,0,.71,.11,.44,0,.07*i,0,aprons[(j.dye+i)%8]);
        k.box('parchment',0,v+.063,.024,.65,.073,.423,0,.07*i);
      }
      k.box('darkWood',.03,.25,0,.052,.51,.51);
    }else if((quay||form==='L02')&&/^(cable|winch|ferry|hoist|anchor|oars)$/.test(job)){
      for(let i=0;i<4;i++)k.ring('thatch',0,.071+i*.108,0,.36-i*.022,.071,Math.PI/2);
      k.rod('thatch',[.25,.41,.12],[.48,.056,.22],.058);
      for(const a of both)k.ball('wood',a*.27,.5,.066,.085,.145,.102,0xef9455);
    }else if(mine||form==='L05'||job==='sample'){
      k.box('wood',0,.19,0,.92,.38,.68);
      for(const s of both)k.box('iron',s*.31,.2,0,.068,.42,.71);
      for(let i=0;i<7;i++)k.ball(i%3?'strataRock':'copper',.253*(i%3-1),.403+.091*Math.sin(i+1),
        i===6?-.19:Math.sin(i*13)*.22,.17,.18,.176,i%2?0xd79572:0x978675);
    }else if(form==='L09'||form==='L04'||quay||form==='L14'){
      k.cylinder('wood',0,.24,0,.432,.3,.48,10);
      for(const h of [.11,.34,.467])k.ring('bamboo',0,h,0,.3+.26*h,.038,Math.PI/2);
      const fish=quay&&job!=='reeds'&&job!=='salt';
      for(let i=0;i<7;i++){
        const a=i*2.4,r=.094*Math.sqrt(i),x=r*Math.cos(a),z=r*Math.sin(a);
        if(fish){
          k.box('daylight',x,.48+i*.019,z,.41,.092,.114,.12,.45*Math.sin(i));
          k.box('slate',x-.19,.54+i*.019,z,.082,.055,.16,0,.45);
        }else k.ball(job==='salt'?'frost':form==='L14'?'thatch':job==='reeds'?'bamboo':'leaf',
          x,.51+.11*Math.cos(i*2),z,.14,job==='reeds'?.43:.151,.13,i%2?0xd4e889:0xf8bb69);
      }
    }else if(form==='L11'||job==='saw'){
      for(let i=0;i<6;i++){
        const u=i%3*.23-.23,y=Math.floor(i/3)*.22+.137;
        k.rod('bark',[u,y,-.36],[u,y,.36],.123);
        k.rod('bamboo',[u,y,.36],[u,y,.39],.11);
      }
      k.box('darkWood',0,.25,0,.74,.52,.09);
    }else if(form==='L16'||job==='harness'||job==='hitch'){
      for(let i=0;i<3;i++){
        const h=i===2?.545:.19,u=i===2?0:(i-.5)*.437;
        k.rod('velvet',[-.46,h,u],[.46,h,u],.213,aprons[(j.dye+i+n)%8]);
        for(const t of both)k.ring('bamboo',t*.26,h,u,.215,.031,0,Math.PI/2);
      }
    }else if(job==='wheel'||job==='wagon'){
      k.box('darkWood',0,.134,0,.87,.26,.652);
      for(let i=0;i<3;i++)k.ring('iron',0,.28+i*.123,.017,.358,.062,Math.PI/2);
      k.rod('wood',[-.413,.64,.284],[.427,.58,-.277],.065);
    }else if(form==='L02'&&job!=='sacks'){
      k.box('thatch',0,.268,0,.874,.531,.673);
      for(const t of both)k.box('bamboo',t*.25,.266,0,.073,.58,.708);
      k.box('parchment',0,.543,.104,.268,.031,.297);
    }else{
      k.ball('thatch',0,.34,0,.382,.393,.32,0xedd199);
      k.cylinder('bamboo',0,.72,0,.16,.087,.151,8);
      k.ring('darkWood',0,.665,0,.112,.035,Math.PI/2);
      k.box('velvet',0,.35,.295,.273,.225,.048,0,0,0,aprons[j.dye]);
    }
  });
}
function spokeWheel(k,x,y,z,r,metal=false){
  const rim=metal?'iron':'darkWood';
  k.ring(rim,x,y,z,r,.068);
  k.ring(metal?'bronze':'wood',x,y,z,r-.092,.052);
  for(let i=0;i<5;i++){
    const dx=(r-.06)*Math.cos(i*Math.PI/5),dy=(r-.06)*Math.sin(i*Math.PI/5);
    k.rod(rim,[x-dx,y-dy,z],[x+dx,y+dy,z],.041);
  }
  k.rod('brass',[x,y,z-.095],[x,y,z+.137],.113);
}

function tradeMachine(k,j,rich){
  const {job,side:a,form,phase}=j,ink=aprons[j.dye];
  const mine=form==='L13'||form==='L15',mill=job==='mill';
  const material=mine?'rivetSteel':form==='L06'?'darkWood':'cedarWood';
  const box=(m,x,y,z,w,h,d,color)=>k.box(m,x,y,z,w,h,d,0,0,0,color);
  const rod=(p,q,r=.064,m=material)=>k.rod(m,p,q,r);
  const load=(x,y,z,r=1,n=0)=>consignment(k,j,x,y,z,r,n);
  function frame(w,h,z=-.43){
    for(const s of both){
      box(material,s*w/2,h/2,z,.156,h,.184);
      box('iron',s*w/2,.127,z,.42,.255,.54);
      rod([s*w/2,h-.76,z],[s*(w/2-.61),h-.08,z]);
    }
    box(material,0,h,z,w+.44,.19,.22);
  }
  function bench(w=2.14,h=.87,d=1){
    box('wood',0,h-.071,0,w,.14,d);
    for(const t of both){
      const x=t*(w/2-.18);
      box(material,x,h*.45,0,.16,h*.9,d*.74);
      box('iron',x,h*.81,0,.19,.072,d*.88);
    }
    box('darkWood',0,.26,0,w-.14,.115,.132);
    k.contact(0,0,0,w+.43,d+.52);
  }
  function hoist(){
    if(form==='L16'&&job==='hoist'&&j.shape==='court'){
      // 商队在围院里卸下整匹布，竖绞盘牵着板车进院。骑楼则抬货上二层。
      const x=-a*.87;
      k.cylinder('darkWood',x,1.36,-.23,.169,.224,2.7,9);
      for(const t of both)rod([x+t*.471,.05,-.48],[x,1.309,-.23],.076);
      rod([x,2.52,-.23],[a*.951,2.52,.14],.119);
      rod([x,1.79,-.23],[a*.241,2.504,.014],.077,'iron');
      k.ring('brass',a*.722,2.398,.174,.172,.049);
      for(let n=0;n<6;n++)k.ring('thatch',x,.665+n*.112,-.23,.296,.068,Math.PI/2);
      rod([x,1.381,-.73],[x,1.381,.65],.071);
      rod([x,1.113,-.037],[x,2.378,-.02],.032,'thatch');
      rod([x,2.378,-.02],[a*.722,2.378,.137],.032,'thatch');
      for(const t of both){
        rod([a*.722,2.378,.137],[a*.654+t*.516,.621,.137],.029,'thatch');
        spokeWheel(k,a*.534,.375,t*.527,.337);
        box('wood',a*.534,.53,.431*t,1.539,.203,.118);
      }
      box('wood',a*.534,.468,0,1.506,.134,.946);
      for(let n=0;n<4;n++){
        const z=n===3?.037:n*.28-.28,h=n===3?.951:.696;
        k.rod('velvet',[a*.013,h,z],[a*1.064,h,z],.136,aprons[(j.dye+n*3)%8]);
      }
      return;
    }
    // 夹巷靠后墙的绞车把绳索挑出屋角，开敞货院横架龙门，低处支脚各自受力。
    const derrick=j.shape==='kink'||j.shape==='slot'||form==='L13'&&job==='winch';
    if(derrick&&job!=='anchor'){
      const y=j.shape==='slot'?2.51:3.04;
      for(const t of both){
        rod([-a*1.12,.07,t*.53],[-a*.56,y-.37,-.17],.119);
        rod([-a*.92,.28,t*.36],[a*1.14,y,.04],.106);
        box('iron',-a*1.12,.126,t*.53,.442,.25,.36);
      }
      rod([-a*.56,y-.37,-.17],[a*1.14,y,.04],.055,'iron');
      const drop=mine?1.25:1.61;
      k.ring('brass',a*.91,y-.26,.11,.19,.057);
      rod([a*.91,y-.25,.11],[a*.91,drop,.11],.038,'iron');
      for(const t of both)rod([a*.91,drop,.11],[a*.91+t*.41,drop-.43,.11],.026,'thatch');
      box(material,a*.91,drop-.46,.11,.91,.089,.78);
      if(mine){
        box('mornhallCutRock',a*.91,drop-.16,.11,.684,.54,.687);
        for(const t of both)box('iron',a*.91+t*.21,drop-.16,.11,.048,.564,.701);
        for(let n=0;n<3;n++)box('granite',a*(.13+n*.431),.19,-.36,.381,.369,.48);
      }else load(a*.91,drop-.41,.11,.74);
      spokeWheel(k,-a*.94,.721,.39,.554,mine);
      if(form==='L03'){
        for(let i=-3;i<=3;i++){
          const x=i*.39,r=.37-i*i*.028;
          for(const t of both)rod([x,.11,.48],[x,.66+i*i*.023,.48+t*r],.061,'wood');
        }
        box('darkWood',0,.08,.48,2.87,.158,.19);
      }
      return;
    }
    if(job==='hoist'&&['court','porch','cove'].includes(j.shape)){
      const high=j.shape==='porch'?2.98:3.26;
      frame(2.56,high,.04);
      for(const t of both){
        box('iron',t*1.281,high-.39,.047,.234,.166,.239);
        rod([t*1.256,.95,.04],[t*1.256,.054,.58],.065);
      }
      const u=-a*.28;
      box('iron',u,high-.106,.184,.727,.264,.314);
      for(const t of both)rod([u+t*.188,high-.17,.18],[u+t*.38,.884,.18],.031,'iron');
      box('wood',u,.825,.19,1.31,.152,1.02);
      if(form==='L16'){
        for(let n=-1;n<2;n++)k.rod('velvet',[u-.46,1.073,n*.3],[u+.49,1.073,n*.3],.15,aprons[(j.dye+n+8)%8]);
      }else if(form==='L03'){
        for(let n=-2;n<3;n++){
          const x=u+n*.235;
          rod([x,high-.25,.17],[x,2.12-n*n*.09,.16],.017,'thatch');
          k.ball('slate',x,1.81-n*n*.09,.16,.115,.323,.081);
          box('daylight',x,2.088-n*n*.09,.16,.207,.149,.066);
        }
      }else load(u,.871,.18,.91);
      spokeWheel(k,a*.975,.629,.267,.538,mine);
      return;
    }
    const reach=job==='anchor'?2.06:1.7,top=job==='winch'?2.38:3.29;
    box(material,-a*.91,top/2,-.37,.28,top,.34);
    rod([-a*.91,top-.27,-.37],[a*(reach-.91),top-.27,.22],.124);
    rod([-a*.91,top-1.53,-.37],[a*.27,top-.27,.051],.091);
    for(const t of both)rod([-a*.91,.93,-.37],[-a*.91+t*.49,.09,.27],.084);
    const x=a*(reach-1.03);
    k.ring('iron',x,top-.41,.22,.173,.057);
    const y=job==='anchor'?1.73:1.24;
    rod([x,top-.43,.22],[x,y,.22],.044,'iron');
    if(job==='anchor')k.addModel('street.anchor',{x,y:.17,z:.22,h:1.63,w:1.16,lights:false});
    else{
      for(const t of both)rod([x,y,.22],[x+t*.41,y-.49,.22],.033,'thatch');
      box('wood',x,y-.54,.22,.94,.08,.74);
      load(x,y-.51,.22,.77);
    }
    spokeWheel(k,-a*.89,.77,.15,.53,mine);
    if(job==='winch')for(let i=0;i<6;i++)k.ring('thatch',-a*.89,.77,-.31+i*.066,.25,.051);
  }
  if(['hoist','anchor','winch'].includes(job)){
    hoist();
  }else if(['hull','ferry','oars','nets','reeds','fish','salt','cable'].includes(job)){
    if(job==='ferry'&&form==='L16'&&j.shape==='kink'){
      // 商队的驳运分为装船和接车。弯街容下两轮小车，舷边摆一段高低滚轴。
      for(let i=0;i<6;i++)rod([.43+i*.193,.273,-.489],[.43+i*.193,.273,.49],.098,'wood');
      for(const t of both){
        box('iron',.91,.15,t*.428,1.25,.301,.12);
        spokeWheel(k,-.51,.525,t*.59,.523);
        box('cedarWood',-.51,.82,t*.491,1.76,.41,.103);
        rod([.31,.727,t*.391],[1.31,1.26,t*.391],.064);
      }
      box('wood',-.51,.618,0,1.74,.16,1.024);
      for(const t of both)load(-.52+t*.391,.701,0,.92,1);
    }else if(job==='hull'||job==='ferry'){
      for(const t of both)box('darkWood',t*.81,.22,0,.162,.43,1.29);
      for(let i=-4;i<=4;i++){
        const w=.545-i*i*.026,x=i*.318;
        for(const t of both){
          rod([x,.37,0],[x,t===1?.92:1.12,t*w],.065,'wood');
          if(i<4)rod([x,.91+i*i*.022,t*w],[x+.318,.91+(i+1)**2*.022,t*(.545-(i+1)**2*.026)],.07);
          if(job==='ferry')k.box('cedarWood',x,.64,t*w*.51,.32,Math.hypot(.58,w),.079,t*.66);
        }
        box('darkWood',x,.38,0,.324,.14,.15);
      }
      if(job==='ferry'){
        box('wood',-.38,1.6,0,.118,2.45,.114);
        box('velvet',.13,2.21,0,1.05,.87,.078,ink);
        rod([-.38,2.74,0],[1.18,1.18,0],.026,'thatch');
      }
    }else if(job==='cable'&&form==='L10'&&j.shape!=='porch'){
      frame(2.38,2.26);
      for(let i=0;i<7;i++){
        const x=i*.338-1.05;
        rod([x,2.27,-.38],[x+.35,.33,.379],.023,'bamboo');
        rod([x+.33,2.27,-.38],[x,.33,.379],.024,'thatch');
        if(i%2===0)k.ball('wood',x,1.96,-.298,.113,.16,.104,0xff9761);
      }
      k.ring('thatch',-.93,.643,.361,.53,.084);
      k.ring('bronze',-.93,.643,.361,.381,.06);
    }else if(job==='cable'){
      for(const t of both){
        spokeWheel(k,t*.62,.74,t*.2,.655);
        box('wood',t*.62,.37,-.45,.31,.74,.69);
        for(let i=0;i<4;i++)k.ring('thatch',t*.62,.74,t*.2-.35+i*.07,.411,.052);
      }
      rod([-.62,1.24,.12],[.62,1.24,.27],.042,'thatch');
    }else if(job==='oars'&&j.shape==='stoop'){
      bench(2.31,.647,1.04);
      for(let i=0;i<3;i++){
        const z=i*.31-.28;
        rod([-1.36,.733,z],[1.06,.799,z],.044,'bamboo');
        k.box('cedarWood',.812,.79,z,.98,.081,.234,0,.04,.029);
      }
      for(const t of both)box('darkWood',1.026*t,.822,0,.102,.33,1.12);
    }else if(job==='oars'||job==='reeds'){
      frame(2.05,1.79);
      for(let i=-3;i<=3;i++){
        const x=i*.29,y=1.6+.14*Math.sin(i*2.56);
        if(job==='oars'){
          rod([x-.31,0,.41],[x+.34,y+.79,-.21],.052,'bamboo');
          k.box(i%2?'wood':'copperPatina',x+.29,y+.51,-.18,.215,.78,.093,-.22,0,-.24);
        }else for(let t=0;t<4;t++)rod([x,.1,.25],[x+(t-1.5)*.125,y+.27,.19*t-.33],.041,'bamboo');
      }
      box('wood',0,.77,.28,2.36,.155,.17);
    }else{
      frame(2.38,2.31);
      if(job==='nets'){
        for(let i=-5;i<6;i++){
          const x=i*.205,low=.46+.027*i*i;
          rod([x,2.31,-.41],[x*.84,low,.28],.022,'thatch');
          k.ball('wood',x,2.18,-.34,.083,.142,.076,i%2?0xe68146:0xd4b780);
          if(i<5)for(let t=1;t<7;t++)rod([x*(1-.026*t),2.29-t*(2.24-low)/6,-.41+t*.114],
            [(x+.205)*(1-.026*t),2.29-t*(1.78-.027*(i+1)**2)/6,-.41+t*.114],.015,'bamboo');
        }
      }else if(job==='fish'){
        for(let i=-3;i<=3;i++){
          rod([i*.29,2.3,-.39],[i*.29,1.99,-.33],.023,'thatch');
          k.ball(i%2?'slate':'daylight',i*.29,1.66,-.34,.139,.389,.089);
          box('daylight',i*.29,2.01,-.34,.239,.108,.06);
        }
        bench(2.36,.83,.8);
        load(-.49,.83,.04,.88);
      }else{
        for(let i=0;i<3;i++){
          const y=.38+i*.67;
          k.box('bamboo',0,y,-.11,2.13,.116,.8,.19);
          for(let t=-2;t<=2;t++)k.ball('snow',t*.39,y+.12,-.066,.27,.122,.29);
        }
      }
    }
  }else if(['drill','sample','ore','chute','hopper','slide','quarry','scale'].includes(job)){
    if(job==='hopper'||job==='slide'||job==='chute'){
      frame(1.98,2.68);
      const down=job==='slide'?.88:1.71;
      for(let i=0;i<8;i++){
        const x=a*(i-3.5)*.294,y=.39+(7-i)*down/7;
        k.box(material,x,y,0,.39,.14,.89,0,0,-a*Math.atan2(down,2.1));
        for(const s of both)k.box('iron',x,y+.14,.421*s,.39,.29,.086,0,0,-a*Math.atan2(down,2.1));
        if(i===1||i===5)load(x,y+.18,0,.56,i);
        if(i===1||i===6)box(material,x,y/2,0,.175,y,.73);
      }
      if(job==='hopper'){
        k.cylinder('rust',-a*.84,2.37,0,.652,.242,.89,7);
        k.ring('brass',-a*.84,2.81,0,.642,.065,Math.PI/2);
      }else load(a*1.24,.06,.44,.89);
    }else if(job==='ore'){
      k.addModel('street.oreCart',{x:-a*.13,y:.04,z:0,yaw:1.54,w:1.26,d:2.14,lights:false});
      for(const t of both)box('iron',0,.054,.47*t,2.88,.104,.079);
      load(-a*.92,.01,.51,.73);
    }else if(job==='scale'){
      frame(2.27,2.66);
      box('iron',0,2.26,-.47,.163,.77,.162);
      k.box('brass',0,2.07,0,2.39,.159,.136,0,0,.212);
      for(const t of both){
        const y=1.08+t*.214;
        for(const u of both)rod([t*.88,y+1,0],[t*.88+u*.46,y,0],.024,'iron');
        k.cylinder('bronze',t*.88,y,0,.51,.35,.136,9);
        if(t<0)load(t*.87,y+.06,0,.79);
        else k.cylinder('iron',t*.88,y+.26,0,.157,.246,.41,7);
      }
      rod([0,2.68,-.43],[0,2.06,0],.057,'brass');
    }else if(job==='drill'){
      frame(1.41,2.51);
      k.cylinder('brass',0,2.24,0,.44,.41,.74,9);
      k.cylinder('iron',0,1.45,0,.131,.063,1.36,8);
      box('granite',0,.48,0,1.48,.96,1.19);
      spokeWheel(k,.73,1.87,.18,.436,true);
    }else if(job==='quarry'){
      box('strataRock',-.48,.66,0,1.27,1.32,1.46);
      box('granite',.51,.46,0,.78,.92,1.37);
      for(let i=0;i<4;i++)box('iron',i*.28-.91,1.42,0,.074,.22,.13);
      rod([.21,.91,.17],[.95,1.69,.22],.067,'wood');
      k.box('iron',.89,1.68,.21,.56,.21,.27,0,0,-.77);
    }else{
      bench(2.46);
      for(let i=0;i<5;i++){
        box('wood',i*.46-.91,1,0,.045,.29,.87);
        k.ball(i%2?'basalt':'copper',i*.46-.72,1.032,.09,.196,.148,.187);
      }
      frame(1.95,2.04);
      for(let i=-1;i<2;i++)k.box('parchment',i*.53,1.71,-.34,.381,.54,.07,0,0,i*.15);
    }
  }else if(job==='tongs'&&j.shape==='slot'){
    // 窄炉道的通长火床与横向辊道同高，出料端露出夹具和烧红的钢坯。
    box('brick',-.59*a,.591,-.212,1.52,1.18,1.12);
    box('iron',-.59*a,1.22,-.211,1.67,.159,1.21);
    for(let t=0;t<4;t++){
      box('basalt',a*(t*.321-1.07),1.33,-.25,.3,.164,.83);
      box('light',a*(t*.321-1.07),1.409,-.26,.179,.07,.623,0xff5821);
    }
    k.cylinder('iron',-.661*a,2.28,-.32,.354,1.051,.89,6);
    k.cylinder('brick',-.661*a,3.076,-.32,.284,.312,1.07,8);
    for(const h of [2.69,3.49])k.ring('rivetSteel',-.661*a,h,-.32,.31,.063,Math.PI/2);
    for(const t of both)box('iron',a*.8,.588,.13+t*.367,1.311,1.174,.13);
    for(let i=0;i<5;i++)rod([a*(.262+i*.268),1.245,-.31],[a*(.262+i*.268),1.245,.56],.099,'bronze');
    box('light',a*.571,1.424,.132,1.777,.123,.193,0xff7c31);
    for(const t of both)rod([a*.47,1.486,.12+t*.088],[a*1.38,1.654,.161-t*.28],.038,'iron');
  }else if(form==='L11'&&job==='smoke'){
    // 熏肉屋是敞开的铁罩和吊钩，烟从坡顶方筒抽走，门下是铺炭的火床。
    frame(2.24,2.236);
    box('brick',0,.276,0,2.242,.544,1.113);
    box('iron',0,.579,0,2.303,.151,1.16);
    for(let i=-4;i<=4;i++){
      k.ball(i%2?'light':'basalt',i*.227,.714,.241,.141,.133,.124,0xff7434);
      box('iron',i*.227,.686,0,.063,.071,.943);
    }
    for(const t of both)k.box('iron',t*.643,2.517,0,1.559,.13,1.197,0,0,-t*.402);
    box('soot',0,2.942,0,.471,.951,.538);
    for(let i=-2;i<=2;i++){
      const x=i*.412;
      rod([x,2.218,-.42],[x,1.958,.041],.033,'iron');
      k.ball('leather',x,1.577,.046,.149,.318+.056*(i%2),.118,0xe98767);
      k.ring('thatch',x,1.789,.035,.14,.028,Math.PI/2);
    }
  }else if(form==='L11'&&job==='stove'){
    box('granite',0,.283,0,2.39,.568,1.143);
    box('iron',0,.914,0,2.16,.761,1.083);
    box('light',0,.884,.557,1.745,.48,.065,0xff8a3a);
    for(let i=-4;i<=4;i++)box('iron',i*.19,.934,.64,.049,.636,.048);
    k.ball('copper',-.309,1.312,0,.633,.476,.519);
    k.ring('brass',-.309,1.683,0,.364,.053,Math.PI/2);
    rod([.69,1.276,-.206],[.69,2.49,-.206],.112,'iron');
    rod([.69,2.49,-.206],[1.224,2.725,-.58],.116,'iron');
    k.rod('wood',[-.48,1.644,.012],[-1.222,2.042,.124],.053);
  }else if(form==='L05'||['thaw','kiln','stove','smoke','ingots'].includes(job)){
    const stack=job==='kiln'||job==='stove'||job==='smoke';
    const x=stack?-.39*a:-.74*a,h=stack?2.59:1.56;
    k.cylinder('brick',x,h*.5,-.27,.545,.733,h,9);
    k.cylinder('iron',x,h+.26,-.27,.206,.578,.548,9);
    k.cylinder('brick',x,h+.91,-.27,.25,.257,.848,8);
    for(const t of [.14,.67,1])k.ring('iron',x,h*t,-.27,.72-.156*t,.069,Math.PI/2);
    box('iron',x,.68,.36,.94,.97,.162);
    box('light',x,.784,.467,.732,.578,.074,0xff6623);
    for(let i=-1;i<=1;i++)box('iron',x+i*.18,.81,.54,.047,.658,.049);
    const u=a*.57;
    if(job==='thaw'||job==='quench'){
      k.cylinder('bronze',u,.46,.18,.59,.55,.919,10);
      k.cylinder('water',u,.913,.18,.544,.544,.048,10);
      k.ring('iron',u,.918,.18,.59,.052,Math.PI/2);
      rod([u-.49,.9,.04],[u+.46,1.646,.31],.071,'iron');
      if(job==='thaw')k.ball('snow',u,.94,.257,.419,.213,.323);
    }else if(job==='bellows'||job==='rollers'){
      spokeWheel(k,u,1.17,.07,.647,true);
      box('iron',u,.44,-.23,.25,.88,.28);
      for(let i=0;i<5;i++)k.ring(job==='rollers'?'copper':'velvet',u,1.14,-.47+.118*i,.46,.08,0,0,0,0xc07740);
    }else if(job==='anvil'||job==='tongs'){
      box('darkWood',u,.42,.23,.71,.84,.686);
      box('iron',u,.943,.22,1.05,.271,.51);
      k.box('light',u-a*.32,1.11,.31,1.25,.063,.184,0,.23,0,0xff8b2f);
      for(const dir of both)rod([u,1.14,.31],[u+a*.82,1.25,.37+dir*.19],.032,'iron');
    }else if(job==='cast'||job==='ingots'){
      for(let i=0;i<5;i++)box('iron',u,.32,-.61+i*.31,1.14,.625,.24);
      for(let i=0;i<4;i++)box(i<2?'light':'copper',u,.67,-.61+i*.31,.92,.113,.19,0xf99b55);
    }else{
      for(let i=0;i<3;i++){
        box('wood',a*.89,.41+i*.586,-.12,.971,.1,.71);
        load(a*.89,.48+i*.586,-.12,.738,i);
      }
      for(const t of both)box('iron',a*.89+t*.441,.853,-.12,.088,1.72,.61);
    }
  }else if(form==='L06'||job==='paper'||job==='lanterns'){
    const press=job==='print'||job==='bind';
    bench(job==='reading'?1.84:2.38);
    if(job==='bind'&&j.shape==='court'){
      // 缝订架。待装的书芯、摊开的封皮与压印用的螺旋机形成不同工序。
      frame(1.95,2.15,-.29);
      for(let t=-2;t<=2;t++)rod([t*.298,2.133,-.29],[t*.298,1.098,.21],.017,'thatch');
      for(let t=0;t<4;t++)box('parchment',0,.946+t*.101,.096,1.43,.098,.687);
      for(const t of both)k.box('velvet',t*.463,1.302,.142,.92,.079,.791,0,0,t*.083,ink);
      for(const t of both)box('bronze',.773*t,1.347,.37,.189,.113,.24);
    }else if(press){
      frame(1.64,2.61,-.09);
      k.cylinder('iron',0,2,0,.091,.096,1.57,8);
      for(let i=0;i<7;i++)k.ring('brass',0,1.48+i*.135,0,.112,.033,Math.PI/2);
      box('wood',0,1.36,0,1.41,.224,.89);
      box('parchment',0,1.061,0,1.15,.372,.764);
      rod([-.81,2.44,.36],[.63,2.44,-.21],.063,'darkWood');
      if(job==='bind')for(const s of both)k.box('velvet',s*.47,1.08,0,.087,.42,.82,0,0,0,ink);
    }else if(job==='paper'||job==='lanterns'||job==='scroll'){
      frame(2.54,2.8);
      for(let i=-2;i<=2;i++){
        const x=i*.482;
        if(job==='lanterns')k.add('lantern',{x,y:2.78,z:-.4,scale:.81+i*.077,lights:false});
        else{
          const height=1.189+.241*Math.sin(i);
          k.box(i%2?'parchment':'paper',x,2.72-height*.5,-.33,.429,height,.033,.091,0,.058*i);
          if(job==='scroll')box('wood',x,2.72-height,-.25,.49,.084,.131);
        }
      }
      load(-a*.52,.87,.072);
    }else if(job==='books'){
      for(let i=0;i<3;i++){
        box('darkWood',0,1.58+i*.667,-.25,2.31,.123,.49);
        for(let t=-5;t<=5;t++)box('velvet',t*.19,1.26+i*.665,-.258,.165,.52,.44,aprons[(i+5+t)%8]);
      }
      for(const s of both)box('wood',s*1.12,1.814,-.25,.14,2,.52);
    }else{
      for(const s of both)k.box('parchment',s*.29,.964,.07,.553,.097,.71,0,0,s*.18);
      if(job==='ink'){
        for(let t=0;t<5;t++)k.cylinder('obsidian',-.94+t*.175,.999,-.25,.068,.116,.271,7);
        box('cedarWood',.891,1.653,-.363,.166,1.58,.162);
        box('darkWood',.338,2.372,-.365,1.446,.137,.164);
        for(let t=0;t<6;t++){
          const x=t*.211-.193,y=1.588+.111*Math.sin(t*2);
          rod([x,2.33,-.36],[x,y,-.29],.047,'bamboo');
          k.cylinder('obsidian',x,y-.16,-.29,.07,.018,.335,7);
        }
      }
      else if(job==='type')for(let t=0;t<7;t++)box('brass',-.82+t*.27,1.12,-.19,.166,.09,.186);
      else{
        k.addModel('interior.chair.t2',{x:a*.67,z:-.78,yaw:-.25*a,lights:false});
        for(const t of both){
          const u=t*.846;
          box('darkWood',u,1.67,-.436,.114,1.554,.127);
          box('brass',u,2.331,-.184,.126,.084,.736);
          k.add('lantern',{x:u,y:2.349,z:.101,scale:.72,lights:false});
        }
      }
      load(a*.91,.87,.043,.78);
    }
  }else if(['harness','wheel','wagon','hitch','saw','sled','snow','boots'].includes(job)){
    if(job==='wheel'||job==='wagon'||job==='sled'){
      const sled=job==='sled';
      box('wood',0,.64,0,2.16,.23,1.07);
      for(const s of both){
        box('wood',0,.95,.51*s,2.16,.51,.095);
        if(sled){
          box('wood',0,.13,.42*s,2.78,.15,.111);
          rod([1.31,.14,.42*s],[1.54,.44,.42*s]);
          box(material,0,.414,.42*s,1.87,.46,.1);
        }else spokeWheel(k,-.36,.59,.72*s,.557);
        rod([.83,.61,.28*s],[1.66,.82,.29*s]);
      }
      if(job==='wheel'){
        spokeWheel(k,.87,.733,.726,.679);
        box('darkWood',.89,.16,.726,.8,.28,.22);
      }else for(const t of both)load(t*.54,.76,0,1,t);
    }else if(job==='saw'||job==='snow'){
      for(const s of both)for(const t of both)rod([s*.78,.02,t*.46],[s*.78,1.14,-t*.46]);
      if(job==='saw'){
        rod([-1.36,.971,0],[1.41,.971,0],.247,'bark');
        k.box('iron',.29,1.36,0,1.12,.27,.074,0,0,-.42);
      }else{
        for(let t=-1;t<=1;t++){
          rod([t*.519,.18,.44],[t*.52+.32,1.87,-.17],.048,'wood');
          k.box('slate',t*.519,.237,.4,.44,.519,.095,-.37);
        }
        k.ball('snow',.91,.17,.29,.627,.24,.4);
      }
    }else{
      frame(2.31,2.29);
      if(job==='boots')bench();
      for(const t of both){
        if(job==='boots')for(let i=0;i<2;i++){
          const u=t*(.24+i*.47);
          box('darkWood',u,1.194,-.04,.276,.67,.37);
          box('rust',u,1.008,.119,.286,.243,.54);
          box('thatch',u,1.51,-.04,.32,.135,.383);
        }else{
          k.ring('darkWood',t*.59,1.766,-.409,.41,.066);
          for(const s of both)rod([t*.59+s*.14,1.37,-.41],[t*.59+s*.16,.324,-.22],.036,'thatch');
          box('brass',t*.59,1.03,-.3,.42,.095,.11);
        }
      }
      if(job==='hitch')for(const s of both)box('granite',s*1.13,.48,.436,.426,.964,.41);
    }
  }else if(['press','mill','mortar','potions'].includes(job)){
    if(job==='potions'&&j.shape!=='court'){
      box('brick',-.493,.43,.017,1.197,.86,1.076);
      box('iron',-.493,.416,.581,.911,.487,.125);
      box('light',-.493,.417,.66,.71,.277,.055,0xff914e);
      k.ball('copper',-.491,1.23,.017,.576,.669,.529);
      k.ring('brass',-.493,1.354,.017,.575,.055,Math.PI/2);
      k.cylinder('copper',-.493,1.965,.017,.11,.166,.64,8);
      rod([-.493,2.236,.017],[.718,1.91,.013],.081,'copper');
      rod([.718,1.91,.013],[.718,1.11,.013],.061,'copper');
      k.cylinder('wood',.718,.428,.013,.516,.407,.852,10);
      for(let i=0;i<5;i++)k.ring('brass',.718,.92+i*.148,.013,.363-.037*i,.038,Math.PI/2);
      k.ball('copperPatina',.492,.298,.611,.171,.267,.166);
    }else if(job==='potions'){
      bench();frame(2.18,2.37);
      for(let i=-2;i<=2;i++){
        k.ball(i%2?'copperPatina':'stainedGlass',i*.397,1.16,.094,.172,.24,.166);
        k.cylinder('brass',i*.397,1.437,.094,.057,.081,.147,8);
        rod([i*.397,2.34,-.46],[i*.397-.051,1.93,-.47],.029,'thatch');
        k.ball('leaf',i*.397-.051,1.91,-.47,.14,.197,.117);
      }
    }else{
      const r=mill?.93:.694;
      k.cylinder('granite',0,.444,0,r,.62,.88,12);
      k.ring('stone',0,.88,0,r-.08,.125,Math.PI/2);
      if(mill){
        k.cylinder('weatheredStone',0,1.087,0,.796,.81,.372,12);
        rod([.47,1.29,0],[.47,1.74,0],.079);
        rod([.47,1.74,0],[1.45,1.67,0]);
      }else if(job==='press'){
        frame(1.84,2.591,.02);
        rod([0,1.07,0],[0,2.81,0],.131);
        k.cylinder('wood',0,1.24,0,.601,.61,.235,10);
        rod([-.94,2.04,0],[.72,2.13,0],.044,'iron');
      }else rod([-.24,.83,.04],[.54,2.14,.14],.114,'bamboo');
    }
  }else if(['rake','grain','flail','bamboo','tools','sacks'].includes(job)){
    if(job==='rake'||job==='tools'||job==='flail'){
      frame(2.16,1.41,-.19);
      for(let i=-1;i<=1;i++){
        const x=i*.63;
        rod([x-.24,.09,.27],[x+.32,2.36,-.34],.041,'bamboo');
        if(job==='flail')rod([x+.32,2.36,-.34],[x+.68,1.64,.17],.084,'bamboo');
        else{
          box('wood',x-.24,.24,.28,.57,.084,.118);
          for(let t=-2;t<=2;t++)box('iron',x-.24+t*.123,.122,.325,.048,.227,.048);
        }
      }
    }else if(job==='bamboo'&&j.shape!=='fold'){
      // 下坡路的一头是稻架，另一头放脱粒板，谷粒沿坡落到簸箕里。
      for(const t of both)for(const s of both)rod([t*1.09,0,s*.54],[t*.959,2.082,-s*.088],.065,'bamboo');
      rod([-1.36,1.867,0],[1.36,1.867,0],.08,'bamboo');
      for(let t=-2;t<=2;t++)for(const s of both){
        const x=t*.354;
        rod([x,1.96,.01],[x+.095*s,1.013,s*.388],.093,'thatch');
        k.ball('thatch',x+.096*s,.987,s*.39,.123,.219,.132);
      }
      k.box('wood',0,.312,.4,1.58,.117,.881,-.63);
      for(let i=-4;i<=4;i++)box('iron',i*.172,.562,.42,.048,.323,.045);
    }else if(job==='sacks'){
      for(let i=0;i<6;i++)load(i%3*.72-.68,Math.floor(i/3)*.679,.06,.93,i);
      k.box('wood',0,.17,-.45,2.42,.31,.15);
    }else{
      for(let t=-1;t<=1;t++)for(let i=0;i<8;i++){
        const x=t*.786+.262*Math.cos(i*1.29);
        rod([x,.06,.31*Math.sin(i)],[t*.786+(x-t*.786)*1.54,1.61+.33*Math.cos(i+t),.24*Math.sin(i)],.071,job==='bamboo'?'bamboo':'thatch');
        if(!i||i===7)k.ring('wood',t*.786,i?.5:.93,0,.291,.043,Math.PI/2);
      }
    }
  }else{
    // 斜竹匾、苗盘、果筐及层架。茶叶、果实和菜苗分别用枝叶、圆果和格苗。
    const flat=job==='winnow'||job==='sieve',garden=form==='L09';
    const levels=flat?3:job==='seedlings'?2:1;
    if(!flat)bench(2.41,.748,1.15);
    for(let i=0;i<levels;i++){
      const y=flat?.55+i*.632:.82+i*.536;
      for(const t of both){
        const x=t*.556;
        if(flat||job==='tea'){
          k.cylinder('bamboo',x,y,0,.557,.48,.108,11);
          k.ring('thatch',x,y+.086,0,.539,.049,Math.PI/2);
          for(let q=-1;q<=1;q++)k.ball(job==='tea'?'leaf':'thatch',x+q*.19,y+.12,0,.179,.093,.297);
        }else if(garden||job==='orchard'){
          box('wood',x,y,0,1.03,.159,.968);
          for(let n=0;n<9;n++){
            const u=x+n%3*.291-.29,v=Math.floor(n/3)*.293-.291;
            if(job==='orchard')k.ball(n%2?'lacquer':'thatch',u,y+.226,v,.174,.177,.156);
            else{
              k.cylinder('brick',u,y+.159,v,.148,.116,.171,7);
              k.ball('leaf',u,y+.297,v,.151,job==='seedlings'?.132:.269,.124,n%2?0xaddb8a:0xd9ee99);
            }
          }
        }else load(x,y+.04,0,.92,i);
        if(flat||levels>1)box('darkWood',t*1.11,y*.5,0,.138,y,.18);
      }
      if(flat||levels>1)for(const t of both)box('bamboo',0,y-.091,t*.26,2.34,.112,.115);
    }
    if(job==='herbs'||job==='greens'||job==='winnow'){
      frame(2.29,2.47,-.62);
      if(job==='winnow')spokeWheel(k,-1.12,1.19,.464,.53);
      else for(let t=-3;t<=3;t++){
        k.ball('leaf',t*.322,1.95-.146*Math.cos(t),-.66,.147,.34,.164);
        rod([t*.321,2.49,-.66],[t*.322,1.86,-.66],.039,'bamboo');
      }
    }
  }
  if(rich&&!['hull','ferry','wheel','quarry'].includes(job))load(-a*1.12,.055,.54,.631,2);
}

// 街肩的二道工序。局部范围 2.46 × 1.28 m，朝向工人的端头由规则层单独留空。
// 由行业决定实物，窄位置缩短机架，所有支脚随场地标高一起变化。
// 街口复秤与坡底大秤分开。坪边留车宽，秤盘偏到架外，配重在另一头。
// 短台放游砣与量斗，卸料台的长架则跨过矿车，并用偏坡屋顶挡落石。
function oreBalance(k,loading){
  const h=loading?2.36:1.64;
  for(const t of both){
    k.box('mornhallCutRock',t*.956,.132,-.343,.468,.27,.486);
    k.box('darkWood',t*.956,h*.5,-.343,.147,h,.191);
    k.rod('iron',[t*.956,h-.571,-.343],[t*.433,h-.066,-.343],.055);
    if(loading){
      k.rod('iron',[t*.956,h-.401,-.343],[t*.956,h+.07,.484],.06);
      k.box('iron',t*.956,.277,-.343,.21,.12,.23);
    }
  }
  k.box('wood',0,h,-.343,2.391,.163,.204);
  if(loading){
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.399;
      k.box(i%2?'kalmorRoofIron':'zincRoof',x,h+.194,-.051,.404,.126,1.18,-.243);
    }
    k.box('wood',0,h+.317,.516,2.408,.106,.13);
    for(const s of both)k.box('brass',s*1.066,h-.01,-.23,.081,.231,.054);
  }else{
    k.box('basalt',0,.173,0,2.126,.347,1.104);
    k.box('rivetSteel',0,.39,0,2.242,.09,1.138);
  }
  const y=h-.271;
  k.rod('iron',[0,h,-.321],[0,y,.199],.042);
  k.box('brass',0,y,.199,1.793,.091,.091,0,0,.128);
  k.ring('iron',0,y,.247,.114,.028);
  for(let i=-2;i<=3;i++)k.box('iron',i*.17,y+i*.021,.253,.021,.12,.022);
  const low=loading?1.231:.62;
  for(const t of both)k.rod('iron',[-.623,y-.081,.195],[-.623+t*.31,low,.195],.021);
  k.cylinder('bronze',-.623,low,.195,.387,.273,.11,10);
  k.ball('strataRock',-.628,low+.141,.195,.211,.152,.21);
  k.rod('iron',[.686,y+.082,.197],[.686,y-.336,.197],.037);
  k.cylinder('iron',.686,y-.401,.197,.102,.19,.223,8);
  if(!loading){
    k.box('parchment',.42,.463,.247,.588,.048,.388,0,-.1);
    k.cylinder('copper',.881,.581,.251,.124,.136,.271,8);
  }
}

// 靠路一侧预留约 2.4 × 1.25 米。车轮朝外，车尾板向业主一侧放下。
function handCart(k,j,books=false){
  for(const t of both){
    spokeWheel(k,-.236,.44,t*.463,.382,books);
    k.box('darkWood',.081,.53,t*.303,2.184,.113,.103,0,0,.107);
    k.box('wood',-.278,.84,t*.368,1.692,.395,.103);
    k.box('iron',.483,.308,t*.288,.078,.627,.084,0,0,.146);
  }
  k.box('wood',-.278,.621,0,1.672,.101,.814);
  k.box('cedarWood',-1.086,.854,.017,.095,.457,.781);
  k.box('cedarWood',.832,.539,.017,.768,.089,.768,0,0,-.336);
  for(let n=0;n<2;n++)consignment(k,j,-.631+.764*n,.683,0,.811,n);
  if(books){
    for(const t of both)k.box('wood',-.288+t*.721,1.36,-.318,.073,1.267,.096);
    k.box('velvet',-.283,1.887,-.083,1.818,.091,.983,.247,0,0,aprons[j.dye]);
    k.box('wood',-.279,1.446,-.289,1.52,.084,.399);
    for(let i=0;i<7;i++)k.box('velvet',-.844+i*.182,1.646,-.266,.151,.36,.328,0,0,0,aprons[(i+j.dye)%8]);
  }
}

function hullCradle(k,closed){
  for(const t of both)for(const s of both)
    k.rod('darkWood',[t*.721,.015,s*.523],[t*.721,.719,-s*.424],.081);
  k.box('darkWood',0,.519,0,2.367,.166,.174);
  for(let i=-3;i<=3;i++){
    const x=i*.327,b=.492-.039*i*i,h=.58+.029*i*i;
    for(const s of both){
      k.rod('wood',[x,.531,0],[x,h+.388,s*b],.064);
      if(closed||s>0)k.box('cedarWood',x,h+.233,s*b*.787,.371,.323,.107,-s*.376,.209*i*s,.114*i);
      k.box('bamboo',x,h+.399,s*b,.374,.088,.109,0,.209*i*s,.114*i);
    }
  }
  k.rod('wood',[-1.072,1.266,-.149],[1.16,1.294,.193],.043);
  k.box('bamboo',.844,1.297,.144,.679,.066,.213,0,-.15);
}

function finishingBench(k,j,lod){
  const {form,job,shape,side:a}=j,shade=aprons[j.dye];
  const box=(m,x,y,z,w,h,d,c)=>k.box(m,x,y,z,w,h,d,0,0,0,c);
  function legs(h,m='darkWood'){
    for(const s of both){
      box(m,s*.91,h/2,0,.149,h,.914);
      k.rod(m,[s*.924,h*.234,0],[s*.518,h-.09,0],.054);
    }
    box('wood',0,h-.061,0,2.367,.126,1.083);
  }
  if(form==='L13'||form==='L15'){
    const quarry=job==='winch'||job==='drill';
    if(form==='L15'&&job==='sample'){
      oreBalance(k,false);
    }else if(job==='winch'&&shape==='slot'){
      // 前台的小吊具与配重同落在已留出的矿车位上。
      box('granite',0,.213,0,2.216,.423,1.083);
      box('iron',-.709,1.29,-.147,.172,2.023,.177);
      k.rod('wood',[-1.144,2.042,-.148],[.954,2.294,.125],.122);
      k.rod('iron',[-.705,1.343,-.147],[.339,2.213,.041],.073);
      k.ring('brass',.826,2.197,.118,.169,.056);
      for(let i=0;i<9;i++)k.ring('iron',.817,1.985-i*.102,.123,.079,.027,0,i%2*1.571);
      k.cylinder('rust',.817,.854,.126,.341,.277,.471,9);
      k.ring('iron',.817,1.095,.126,.327,.042,Math.PI/2);
      spokeWheel(k,-.632,1.197,.072,.478,true);
    }else if(quarry){
      for(let i=0;i<3;i++){
        const x=(i-1)*.729,h=[.46,.861,.588][i];
        box(i?'mornhallCutRock':'granite',x,h/2,0,.691,h,1.064);
        if(i===1)for(let t=-1;t<=1;t++)box('iron',x+.16*t,h+.059,.047,.059,.122,.107);
      }
      k.rod('wood',[-.91,.571,-.35],[.153,1.061,.177],.056);
      k.box('iron',.123,1.07,.179,.19,.247,.671,-.22,.23,.3);
    }else if(job==='chute'||job==='hopper'||job==='ore'){
      for(const t of both){
        box('iron',0,.077,t*.447,2.413,.151,.123);
        for(const u of both)k.ring('iron',u*.68,.273,t*.481,.18,.059);
        k.box('rust',0,.679,t*.436,1.986,.557,.141,t*.35);
        k.box('iron',t*.918,.679,0,.143,.558,.863,0,0,-t*.29);
      }
      box('basalt',0,.52,0,1.8,.263,.816);
      for(let i=0;i<7;i++)k.ball(i%4?'strataRock':'copper',.414*(i%4)-.587,.762+i%3*.119,
        i%2?-.167:.135,.262,.259,.253);
      if(form==='L15'&&job==='chute')oreBalance(k,true);
    }else{
      legs(.731);
      for(let i=0;i<5;i++){
        box('wood',-.906+i*.367,.867,.024,.047,.267,.965);
        for(const t of both)k.ball(i%2?'copper':'basalt',-.732+i*.367,.86,t*.225,.157,.134,.141);
      }
      k.box('parchment',.87,.766,.087,.49,.04,.698,0,.07);
      k.rod('bamboo',[.745,.817,-.159],[.95,.811,.321],.031);
    }
  }else if(form==='L09'){
    if(job==='tea'){
      // 带斜檐的焙茶炉。摇把接到炉上圆筒，斜撑留出添柴口。
      box('brick',-.253,.32,0,1.611,.634,1.068);
      box('iron',-.268,.669,0,1.671,.088,1.137);
      box('light',-.251,.325,.532,.887,.222,.048,0xff8437);
      k.rod('copper',[-.957,1.015,0],[.441,1.015,0],.38);
      for(const t of both){
        k.ring('iron',-.257+t*.597,1.015,0,.387,.043,0,Math.PI/2);
        box('wood',t*1.071,1.131,-.432,.111,2.263,.126);
        k.rod('wood',[t*1.071,1.627,-.432],[t*1.071,2.092,.416],.057);
      }
      for(let i=-3;i<=3;i++)k.box(i%2?'cedarWood':'bamboo',i*.342,2.174,0,.344,.098,1.22,.19);
      k.rod('brass',[.444,1.015,0],[.916,1.015,0],.052);
      k.rod('iron',[.916,1.015,0],[.916,.841,.318],.038);
      k.rod('wood',[.916,.841,.318],[1.171,.841,.318],.061);
    }else if(job==='potions'||job==='mortar'||job==='press'){
      legs(.659);
      k.cylinder('granite',-.517,.882,.031,.409,.28,.46,11);
      k.ring('weatheredStone',-.517,1.113,.031,.397,.058,Math.PI/2);
      k.rod('bamboo',[-.547,1.115,.039],[-.199,1.592,-.188],.084);
      for(let i=0;i<5;i++){
        const x=.237+i%3*.331,z=i<3?-.211:.153,h=i%2?.163:.248;
        k.ball(i%2?'copperPatina':'lacquer',x,.648+h,z,.131,h,.143);
        k.cylinder('bamboo',x,.689+2*h,z,.064,.056,.104,7);
      }
    }else{
      box('cedarWood',0,.247,0,2.34,.47,1.03);
      box('mud',0,.499,0,2.18,.039,.896);
      if(job==='seedlings'){
        for(const t of both){
          box('cedarWood',t*1.067,1.048,-.418,.111,2.081,.112);
          k.rod('wood',[t*1.067,1.39,-.42],[t*1.067,1.877,.454],.053);
        }
        // 竹篾半透遮阳，立柱直接固定在育苗槽上。
        for(let n=-5;n<=5;n++)k.box('bamboo',n*.213,2.006,0,.176,.089,1.167,.216,0,0,n%2?0xbd995e:0xe9c982);
        for(let n=-2;n<=2;n++){
          const u=n*.394;
          k.rod('thatch',[u,1.966,.087],[u-.142,.522,.031],.019);
          for(let i=0;i<3;i++)k.ball('leaf',u-.139+i*.055,1.491+.141*i,.148,.117,.112,.089,i%2?0xa7b962:0x799558);
        }
      }
      for(const t of both)k.rod('bamboo',[t*.963,.37,.22],[t*.878,1.65,-.323],.057);
      for(const h of [.836,1.232,1.553])box('bamboo',0,h,.25-h*.331,2.257,.071,.086);
      for(let i=0;i<7;i++){
        const x=(i-3)*.286,h=.926+.414*Math.sin(i*1.4);
        k.rod('leaf',[x,.474,.316],[x-.111,h+.297,-.177],.039);
        for(const t of both){
          k.ball('leaf',x+t*.081,h+t*.13,.051,.16,.158,.096,t===1?0xa8ba60:0x799f5b);
          if(lod===2&&i%2)k.ball('velvet',x+.06*t,h+.158,.076,.069,.094,.057,t>0?0xd08942:0xe65f4c);
        }
      }
    }
  }else if(form==='L11'&&job==='boots'){
    for(const t of both)box('wood',t*.861,.297,0,.163,.59,.937);
    box('wood',0,.641,0,2.346,.11,1.048);
    for(let i=-1;i<=1;i++){
      const x=i*.62;
      box('leather',x,.794,.08,.384,.223,.623);
      box('leather',x,1.086,-.043,.344,.541,.322);
      box('snowSlush',x,1.355,-.041,.387,.128,.357);
      k.rod('wood',[x,.579,-.344],[x,1.567,-.146],.066);
    }
  }else if(form==='L11'||form==='L05'){
    const cold=form==='L11';
    const h=cold?.713:.623;
    box(cold?'granite':'brick',-.341,h*.45,0,1.573,h*.915,1.02);
    box('iron',-.341,h,-.01,1.702,.126,1.108);
    box('water',-.342,h+.068,0,1.521,.047,.866);
    for(const t of both)box(cold?'weatheredStone':'bronze',-.341,h+.118,t*.451,1.673,.19,.097);
    if(cold){
      k.rod('copper',[.867,.021,-.141],[.867,1.46,-.141],.121);
      k.rod('copper',[.867,1.411,-.141],[.237,1.232,.031],.088);
      k.rod('daylight',[.231,1.197,.031],[.18,.779,.05],.032);
      for(let i=-1;i<=1;i++)k.ball('snow',i*.412-.361,h+.18,-.317,.317,.169,.261);
      k.ring('bronze',.873,1.01,-.011,.29,.047);
    }else{
      for(let i=-1;i<=1;i++)k.rod('iron',[-.832+i*.11,h+.18,.33],[.918,h+.386,i*.28],.046);
      box('basalt',.856,.43,0,.546,.859,.966);
      box('copper',.865,.905,0,.569,.082,1.014);
    }
  }else if(form==='L06'&&job==='bind'){
    if(shape==='court'){
      legs(.903);
      for(const t of both)box('wood',t*.931,1.411,-.393,.126,1.352,.114);
      box('wood',0,2.013,-.382,2.23,.127,.122);
      for(let i=-2;i<=2;i++){
        const x=i*.347;
        box('parchment',x,1.659,-.311,.319,.597,.033);
        for(let n=0;n<4;n++)box('soot',x,1.812-n*.091,-.292,.206,.02,.014);
        k.rod('parchment',[x,.991,-.216],[x,.991,.391],.084);
      }
    }else handCart(k,j,true);
  }else if(form==='L06'){
    legs(.807);
    k.box('wood',.073,1.01,-.04,1.341,.09,.757,.409);
    for(const t of both)k.box('parchment',.056+t*.313,1.085,.019,.605,.064,.667,.411,0,.071*t);
    for(let i=0;i<4;i++)k.rod('parchment',[-.969,.895+i*.142,-.409],[-.89,.895+i*.142,.296],.084);
    k.cylinder('obsidian',.963,.941,.052,.146,.168,.234,8);
    k.rod('bamboo',[.963,1.044,.052],[.744,1.644,-.169],.031);
  }else if(job==='wheel'&&form==='L02'){
    for(const t of both){
      box('wood',t*.451,.223,0,.182,.437,1.131);
      k.rod('iron',[t*.451,.47,-.506],[t*.451,.77,.347],.056);
    }
    spokeWheel(k,-.229,.892,0,.788);
    k.rod('darkWood',[.729,0,.448],[.867,1.349,-.334],.052);
    box('iron',.857,1.289,-.317,.577,.311,.318);
  }else if(form==='L03'&&job==='smoke'){
    // 烟房只在下层熏制，上层出鱼台斜靠两排风干架。
    legs(.711);
    for(const t of both)box('darkWood',t*1.034,1.338,-.352,.118,1.473,.123);
    box('wood',0,2.01,-.352,2.36,.117,.134);
    for(let i=-3;i<=3;i++){
      const x=i*.271;
      k.rod('thatch',[x,2,-.352],[x,1.787,-.23],.028);
      k.ball('bronze',x,1.451,-.197,.118,.323,.106);
      k.box('wood',x,1.132,-.179,.204,.137,.08,0,0,i*.062);
    }
    for(let i=-2;i<=2;i++)k.box('slate',i*.311,.788,.19,.183,.122,.537,0,.27);
  }else if(job==='salt'||job==='reeds'){
    legs(.651);
    if(job==='salt'){
      for(const t of both)box('granite',0,.78,t*.447,2.381,.336,.134);
      for(let n=0;n<6;n++)k.ball('frost',n*.331-.836,.783,n%2?.13:-.119,.319,.138+.343*Math.sin(n*.59),.281);
      k.rod('wood',[-1.039,.968,.317],[.824,1.393,.43],.054);
      k.box('iron',-.943,.947,.32,.378,.066,.49,0,0,.192);
    }else{
      for(const t of both)box('bamboo',t*1.071,1.149,-.437,.104,2.298,.115);
      for(let i=0;i<6;i++){
        box(i%2?'bamboo':'thatch',0,.79+i*.216,-.436,2.23,.179,.092);
        k.rod('bamboo',[-1.097,.724+i*.071,.144],[1.114,.724+i*.071,.32],.054);
      }
      for(let i=-3;i<=3;i++)box('darkWood',i*.277,1.387,-.386,.041,1.382,.043);
    }
  }else if(form==='L12'&&job==='hoist'){
    legs(.427);
    for(const t of both){
      box('darkWood',t*.983,1.061,-.372,.147,2.166,.133);
      k.rod('wood',[t*.983,1.621,-.37],[t*.53,2.063,-.37],.069);
    }
    box('darkWood',0,2.09,-.368,2.41,.163,.173);
    k.ring('brass',0,1.947,-.243,.176,.055);
    for(const t of both)k.rod('thatch',[0,1.842,-.19],[t*.629,.821,.08],.036);
    box('wood',0,.818,.057,1.468,.526,.752);
    for(const t of both)box('iron',t*.542,.818,.057,.096,.574,.797);
  }else if(form==='L02'&&job==='ferry'||form==='L03'&&job==='hoist'&&shape==='kink'){
    hullCradle(k,form==='L02');
  }else if(form==='L02'&&['wagon','scale','sacks'].includes(job)){
    handCart(k,j);
  }else if(form==='L02'&&job==='mill'){
    // 出粉口一边是面槽，另一边的锤杵沿高架上下舂米。
    box('granite',0,.281,0,2.223,.559,.991);
    box('thatch',0,.571,0,2.08,.15,.801,0xe4c581);
    for(const t of both){
      box('cedarWood',t*1.018,.961,-.384,.134,1.922,.144);
      box('wood',0,.684,t*.476,2.193,.328,.109);
      box('darkWood',t*.428,1.226+t*.161,0,.14,1.294,.159);
      k.cylinder('wood',t*.428,.913+t*.167,0,.213,.294,.434,8);
    }
    box('wood',0,1.873,-.184,2.387,.156,.597);
  }else if(form==='L04'&&job==='rake'||form==='L14'&&job==='bamboo'&&shape!=='fold'){
    // 搂耙横放在脱粒床上，竹齿顺着谷沟。
    legs(.51);
    for(let t=-3;t<=3;t++)box('thatch',t*.307,.564,0,.302,.111,.716);
    box('wood',.538,.728,0,.101,.131,1.064);
    for(let t=-4;t<=4;t++)box('bamboo',.538,.643,t*.113,.067,.202,.061);
    k.rod('bamboo',[.539,.767,0],[-1.154,1.271,-.096],.051);
    for(const t of both)box('wood',0,.661,t*.489,2.362,.241,.092);
  }else if(form==='L04'&&job==='tea'||form==='L14'&&(job==='bamboo'||job==='winnow')||form==='L02'&&job==='winnow'){
    for(const t of both)for(const s of both)
      k.rod('bamboo',[t*.992,0,s*.467],[t*.894,1.448,-s*.287],.065);
    for(let i=0;i<3;i++){
      const y=.491+i*.429;
      k.box('thatch',0,y,0,2.23,.094,.914,.116);
      for(const t of both)box('bamboo',0,y+.078-t*.053,t*.45,2.264,.126,.086);
      for(let t=-2;t<=2;t++)k.ball('thatch',t*.387,y+.066,.011,.213,.123,.31,0xe9ae54);
    }
    k.rod('wood',[-.876,.038,.579],[.267,1.537,.352],.048);
  }else if(['L14','L04','L02'].includes(form)){
    const pots=job==='tea'||job==='lanterns'||job==='orchard';
    if(pots){
      legs(.783);
      k.ball('copper',-.407,1.061,0,.378,.274,.38);
      k.ring('iron',-.412,1.293,0,.307,.037);
      k.rod('bronze',[-.136,1.061,.162],[.191,1.31,.19],.067);
      for(const t of both)k.cylinder('plaster',.593,.901,t*.257,.165,.081,.218,9);
    }else{
      for(const t of both){
        const x=t*.568,y=t===a?.51:.973;
        k.cylinder('darkWood',x,y/2,.045,.305,.379,y,9);
        k.cylinder('bamboo',x,y+.06,.045,.562,.507,.113,11);
        k.ring('thatch',x,y+.15,.045,.544,.042,Math.PI/2);
        k.ball('thatch',x,y+.152,.05,.49,.144,.449,0xe8b367);
        if(t===a)k.rod('wood',[x-.218,y+.319,-.213],[x+.374,y+.432,.29],.047);
      }
    }
  }else if(form==='L07'&&job==='cable'){
    for(const t of both){
      spokeWheel(k,t*.487,.542,.382,.469);
      k.box('wood',0,.742,t*.347,2.241,.167,.121,0,0,.116);
    }
    k.rod('darkWood',[-.709,1.211,0],[.709,1.211,0],.14);
    for(let i=-4;i<=4;i++)k.ring('thatch',i*.141,1.211,0,.349,.076,0,Math.PI/2);
    for(const t of both)box('iron',t*.687,.978,0,.084,.647,.507);
  }else if(form==='L07'&&job==='hoist'||form==='L01'&&job==='scale'&&shape==='court'){
    handCart(k,j);
  }else if(form==='L01'||form==='L07'||form==='L16'){
    if(form==='L16'&&job==='scale'){
      // 送货人把秤袋挂在候渡凳旁。座面、靠背、凭牌和秤袋相互错开。
      for(const t of both){
        box('darkWood',t*.784,.272,0,.163,.541,.777);
        k.box('wood',t*.784,.692,-.321,.115,.835,.122,-.093);
      }
      for(let n=-1;n<=1;n++)box('cedarWood',0,.554,.227*n,2.277,.092,.207);
      for(let n=0;n<2;n++)box('wood',0,.882+n*.213,-.365,2.165,.16,.1);
      box('velvet',.66,.636,.067,.633,.121,.512,shade);
      k.ball('thatch',-.797,.871,.031,.304,.334,.269,0xc7a476);
      k.ring('darkWood',-.797,1.122,.031,.111,.039,Math.PI/2);
      k.box('parchment',-.672,.912,.248,.223,.274,.026,0,.28,.066);
    }else if(form==='L16'&&job==='ferry'){
      // 驳船转货的一头搭下货辊，另一头用短梯上船。船钩平放，避免重复布卷架。
      for(const t of both)k.box('darkWood',0,.416,t*.429,2.414,.156,.14,0,0,.197);
      for(let n=-4;n<=4;n++){
        const x=n*.261,y=.487+x*.199;
        k.rod('wood',[x,y,-.427],[x,y,.431],.101);
        if(n===-3||n===3)for(const t of both)box('darkWood',x,y/2,t*.417,.129,y,.165);
      }
      consignment(k,j,-.479,.493,0,.855,1);
      k.rod('bamboo',[-1.113,.476,-.499],[1.12,.988,-.49],.05);
      k.ring('iron',1.029,.982,-.489,.112,.035);
    }else if(form==='L16'&&job==='hoist'&&shape!=='slot'){
      box('wood',0,.285,0,2.332,.563,.991);
      for(const t of both){
        box('iron',t*1.01,.946,-.413,.116,1.89,.126);
        k.rod('iron',[t*1.01,1.521,-.419],[t*.573,1.861,-.419],.057);
      }
      box('darkWood',0,1.876,-.413,2.369,.148,.201);
      for(const x of [-.651,.54]){
        k.ring('brass',x,1.708,-.316,.151,.05);
        k.rod('thatch',[x,1.664,-.266],[x,.835,.132],.036);
        consignment(k,j,x,.574,.137,.855,2);
      }
    }else if(job==='wheel'||job==='wagon'||job==='harness'||job==='hitch'||job==='winch'){
      box('wood',0,.23,0,2.29,.451,.87);
      spokeWheel(k,-a*.452,.761,.252,.622);
      box('iron',.737*a,.66,-.122,.151,1.32,.193);
      for(let i=0;i<3;i++)k.ring('darkWood',a*(.479+i*.121),.781,.038,.36,.043);
    }else{
      for(const t of both){
        box('darkWood',.78*t,.346,0,.186,.686,1.12);
        k.rod('wood',[.78*t,.448,-.49],[.78*t,.998,.497],.077);
        k.rod('wood',[.78*t,.448,.49],[.78*t,.998,-.497],.077);
      }
      for(let i=0;i<4;i++){
        const y=i<3?.748:1.072,z=i<3?i*.333-.326:.031;
        k.rod('velvet',[-1.104,y,z],[1.136,y,z],.178,aprons[(j.dye+i*3)%8]);
        for(const t of both)k.ring('bamboo',t*.723,y,z,.185,.025,0,Math.PI/2);
      }
    }
  }else{
    // 桨、缆、船板与鱼货分开。垂网向后张，杆端与工作架相连。
    const net=job==='fish'||job==='nets'||form==='L10'&&['cable','oars'].includes(job)||form==='L03'&&job==='hoist';
    if(net){
      for(const t of both)box('darkWood',t*1.051,.894,-.31,.128,1.788,.14);
      box('bamboo',0,1.717,-.31,2.394,.113,.116);
      for(let i=-4;i<=4;i++){
        const u=i*.212,y=.461+i*i*.019;
        k.rod('thatch',[u,1.69,-.31],[u*.86,y,.363],.022);
        if(i%2===0)k.ball('wood',u,1.56,-.229,.099,.117,.091,i%4?shade:0xeaba78);
        if(i<4)for(let t=1;t<=4;t++)k.rod('thatch',[u,1.69-t*.215,-.31+t*.127],
          [u+.218,1.67-t*.215,-.31+t*.127],.019);
      }
      consignment(k,j,.72,.029,.221,.777,1);
    }else if(job==='oars'||job==='hull'||job==='ferry'){
      for(const t of both)for(const u of both)k.rod('darkWood',[t*.734,0,u*.492],[t*.734,1.09,-u*.414],.068);
      for(let i=0;i<3;i++){
        const z=i*.264-.279;
        k.rod('bamboo',[-1.216,.824,z],[.694,.976,z],.052);
        k.box('cedarWood',.769,.987,z,.821,.094,.233,0,0,.091);
      }
    }else{
      for(const t of both)box('darkWood',.662*t,.481,.049,.138,.962,.896);
      k.rod('iron',[-1.19,.843,.051],[1.19,.843,.051],.086);
      for(const t of both)spokeWheel(k,t*.548,.829,.04,.542,true);
      for(let t=-3;t<=3;t++)k.ring('thatch',t*.155,.841,.05,.324,.081,0,Math.PI/2);
    }
  }
}

// 真实外沿由地床给出。近侧屋身退让时，留在原屋基内的矮脚、货堆和檐柱仍能交代街界。
function tradeEdges(k,bed,lod,j){
  const {layout,form,water,at:ground,waterAt,clearance}=bed;
  const wet=water!==null,mine=form==='L13'||form==='L15',snow=form==='L11';
  const v=layout.views[0],c=Math.cos(v.angle),s=Math.sin(v.angle);
  const wood=wet||form==='L06'||form==='L14',garden=form==='L09'||form==='L04';
  const toe=snow?'granite':wet?'darkWood':mine?'basalt':garden?'moss':'weatheredStone';
  const lip=snow?'snowSlush':wood?'wood':mine?'sandstone':'copingStone';
  function visible(p){
    const u=p.x-v.at.x,w=p.z-v.at.z;
    return {x:u*c-w*s,z:u*s+w*c};
  }
  const pose=(p,yaw,x,z)=>({x:p.x+Math.cos(yaw)*x+Math.sin(yaw)*z,z:p.z-Math.sin(yaw)*x+Math.cos(yaw)*z});
  function inRing(r,p){
    let inside=false;
    for(const [i,b] of r.entries()){
      const a=r.at(i-1);
      if((a.z>p.z)!==(b.z>p.z)&&p.x<a.x+(p.z-a.z)*(b.x-a.x)/(b.z-a.z))inside=!inside;
    }
    return inside;
  }
  const {at,yaw}=j.court;
  const track=mine&&['winch','hoist','drill','hopper'].includes(j.job)||form==='L15'&&j.job==='chute'||
    form==='L05'&&['tongs','rollers','ingots','cast'].includes(j.job);
  // 老街芯仍是一整条可走面。工作间与移交点之间留下使用痕迹，走到真实墙角、
  // 缺口和梯沿即止。弯折走向取两头实际位置，避免在台心画一条等长的示意线。
  if(j.lane){
    const street=layout.surfaces.find(t=>t.id===layout.spawn.surface);
    const {a,b}=j.lane,len=span(a,b),dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
    const y=a.y;
    const station=p=>Math.max(.46,Math.min(len-.46,(p.x-a.x)*dx+(p.z-a.z)*dz));
    const along=(t,n)=>({x:a.x+dx*t-dz*n,z:a.z+dz*t+dx*n});
    const supports=p=>inRing(street.outline,p)&&!street.holes.some(h=>inRing(h,p))&&
      !layout.lots.some(o=>Math.abs(o.base.y-y)<1.2&&inRing(o.footprint,p));
    const project=(m,p,ang,w,d,h,color)=>{
      if(!both.every(t=>both.every(s=>supports(pose(p,ang,w*.5*t,d*.5*s)))))return;
      k.box(m,p.x,y+h*.5,p.z,w,h,d,0,ang,0,color);
    };
    const sideX=(at.x-a.x)*-dz+(at.z-a.z)*dx;
    const main=station(at),near=station(v.at),axis=Math.atan2(-dz,dx);
    const timber=['boardwalk','tree_deck'].includes(street.kind)||street.material==='boardwalk';
    const cart=!timber&&['L01','L07','L16'].includes(form);
    const hard=!timber&&['plaza','quay','yard','street'].includes(street.kind);
    const lane=cart?.685:snow?.563:garden?.458:.632;
    const hand=sideX<0?-1:1;
    const goal=j.rim.find(p=>p.surface===street.id&&Math.abs(station(p.at)-main)>2.4);
    const from=Math.max(.45,Math.min(near,main,goal?station(goal.at):near)-.87);
    const to=Math.min(len-.45,Math.max(near,main,goal?station(goal.at):near)+1.23);
    const width=snow?.574:garden?.598:.39;
    const n=Math.max(4,Math.ceil((to-from)/(cart?.654:.79))),run=(to-from)/n;
    const under=snow?'laneVelk':garden?'mud':wood?'darkWood':'weatheredStone';
    if(form==='L14'&&j.job==='winnow'){
      // 筛床下的接谷席贴在铺地上。篾边压平，不占口字路的转弯净空。
      const center=along(near-1.34,-hand*2.147);
      for(let i=-5;i<=5;i++){
        const p=pose(center,axis,i*.293,0),breadth=1.982-.038*i*i;
        project('thatch',p,axis,.287,breadth,.031,i%2?0xf2bd77:0xc59b54);
        for(const t of both)project('bamboo',pose(p,axis,0,t*breadth*.474),axis,.289,.085,.052,0xbb8741);
      }
    }
    if(form==='L03'&&j.job==='hoist'&&j.shape==='kink'||form==='L10'&&j.job==='oars'&&j.shape==='stoop'){
      const berth=j.rim.at(-1);
      if(berth?.surface===street.id){
        // 抽换肋骨的两根滑木接到实测修船架脚下。避开下水口和斜岸。
        const start=station(berth.at),end=station(v.at),pos=along(start,0);
        const shift=(berth.at.x-pos.x)*-dz+(berth.at.z-pos.z)*dx;
        const n=Math.ceil(Math.abs(end-start)/.41);
        for(let m=0;m<n;m++){
          const f=(m+.5)/n,p=along(start+(end-start)*f,shift*(1-.36*f));
          if(m%2===0)project('wood',p,axis,.132,1.48,.031,0xc39b68);
          for(const t of both)project('cedarWood',pose(p,axis,0,t*.525),axis,.42,.139,.05,0xd79861);
        }
      }
    }
    if(form==='L07'&&j.job==='cable'&&!j.bank){
      // 绞车无法移到窄桥上时，把卷轮留在自家檐下，仅让耐磨滑木接到桥板。
      for(let i=0;i<7;i++){
        const t=near+(i-3)*.372,center=along(t,.059*(i-3)**2*hand);
        project('cedarWood',center,axis,.351,1.721,.038,0xd1ab73);
        for(const u of both)project('rivetSteel',pose(center,axis,0,u*.657),axis,.358,.11,.058,0xb48e65);
      }
    }
    // 交接车进不了窄肩时，在可走面内嵌转运用的承压板。由作坊沿街芯转向桥口，
    // 越过井口、宅地或外轮廓即止。车道边缘保留石面，中央仍能通行。
    const apronClear=j.rim.every(r=>visible(r.at).z<.45);
    if(hard && apronClear && !snow && !garden && /^(winch|hoist|cable|press|winnow)$/.test(j.job)){
      const sign=near<main?-1:1;
      const start=Math.max(.6,Math.min(len-.6,near+sign*2.8));
      const stop=Math.max(.6,Math.min(len-.6,main-sign*.58));
      const count=Math.ceil(Math.abs(stop-start)/.47);
      for(let i=0;i<count;i++){
        const u=(i+.5)/count,t=start+(stop-start)*u;
        const across=hand*Math.min(1.74,j.lane.width*.31)*Math.cos(u*Math.PI*.75);
        const turn=axis+sign*hand*.26*Math.sin(u*Math.PI*.75);
        const center=along(t,across);
        if(!both.every(s=>supports(pose(center,turn,0,s*.82))))continue;
        const length=Math.abs(stop-start)/count;
        const iron=j.job==='winch'||j.job==='hoist';
        project(iron?'rivetSteel':'darkWood',center,turn,length*.965,1.56,.025,iron?0xa28e76:0xaa8b6b);
        for(const s of both)project('iron',pose(center,turn,0,s*.59),turn,length,.079,.035,0xaa9274);
      }
    }
    if(track&&Math.abs(at.y-y)<.05&&Math.abs(sideX)>1.45){
      // 由货口向街心切入，再向实际交接点转弯。双轨共用一条曲线的法向，
      // 转弯处两段共用同一端点。遇到坡口、地洞或另一座房的地基便设止挡。
      const target=goal?station(goal.at):near;
      const dir=Math.abs(target-main)>1.91?Math.sign(target-main):main<len*.5?1:-1;
      const end=Math.max(.76,Math.min(len-.76,main+dir*Math.max(3.86,Math.min(7,Math.abs(target-main)+1.08))));
      const count=Math.max(7,Math.ceil(Math.hypot(end-main,sideX)/.542));
      let prev=null,last=null;
      for(let i=0;i<=count;i++){
        const t=i/count,u=1-t,center=along(main+(end-main)*t*t,sideX*u*u);
        const theta=axis-Math.atan2(-sideX*u,(end-main)*t);
        const pts=both.map(sign=>pose(center,theta,0,sign*.453));
        if(!supports(center)||!pts.every(supports)){
          if(prev)break;
          continue;
        }
        project('darkWood',center,theta,.153,1.302,.038,0xc5a283);
        if(prev)for(const [k0,p] of pts.entries()){
          const q=prev[k0],angle=Math.atan2(q.z-p.z,p.x-q.x);
          const x=(q.x+p.x)/2,z=(q.z+p.z)/2,length=span(q,p)+.023;
          k.box('iron',x,y+.042,z,length,.044,.083,0,angle);
          k.box('rivetSteel',x,y+.067,z,length,.018,.046,0,angle);
        }
        prev=pts;last={center,theta};
      }
      if(last){
        project('darkWood',last.center,last.theta,.213,1.411,.09,0xaf7948);
        for(const p of prev)project('iron',p,last.theta,.12,.135,.111,0xbb8062);
      }
    }
    for(let i=0;!track&&i<n;i++){
      const t=from+(i+.5)*run,seed=stableCode([j.phase,i]),m=hand*Math.min(.89,.057*(t-near)**2);
      const ang=axis-Math.atan(hand*Math.max(-.21,Math.min(.21,(t-near)*.09)));
      if(form==='L12'&&j.job==='winch'){
        // 牵船索沿码头的单根磨木收进绞盘，间置铜包箍。
        project('cedarWood',along(t,m),ang,run,.43,.041,0xb68e61);
        project('thatch',along(t,m),ang,run,.08,.064,0xb49a6b);
        if(i%3===0)project('bronze',along(t,m),ang,.104,.495,.074);
      }else if(cart){
        for(const s of both){
          const p=along(t,m+s*lane);
          if(seed%5)project(under,p,ang,run*.98,.185,.022,0x927262);
          project(wood?'wood':'mud',p,ang,run*.79,.089,.027,0xa4846b);
        }
      }else if(!timber&&(snow||garden||form==='L14')){
        // 驿路扫雪与林间磨耗。错开的碎铺面交给原地纹，边缘顺车道渐隐。
        for(const s of [-1,0,1]){
          if(s!==0&&(seed+s)%5===0)continue;
          const len=.51+(seed>>>4)%21*.012;
          const p=along(t+s*.097,m+s*lane);
          project(snow?under:s===0?'weatheredStone':'moss',p,ang+((seed+s)%11-5)*.024,
            len,width-.019,.018+(s+1)*.003,snow?0xbfc5ce:s===0?0xa49774:0x8b9069);
        }
      }else if(hard&&seed%3!==0){
        const w=.85+(seed%4)*.173;
        project(wet?'granite':'weatheredStone',along(t,m-.13),ang,run*.93,w,.023,seed%2?0x9c9182:0x897c72);
      }else if(!hard&&i%4===1){
        project('darkWood',along(t,m),ang,.16,1.896,.024,0x997c63);
        for(const s of both)project('iron',along(t,m+s*.719),ang,.184,.141,.038,0xb78263);
      }
    }
    if((garden||snow||wet||form==='L07')&&hard&&!track&&(['court','kink','stoop'].includes(j.shape)||garden||form==='L02')){
      // 斜街的侧沟随街转折，木桥铺地不做石沟。
      const side=-hand*Math.min(1.364,j.lane.width*.32);
      const spill=garden||form==='L02';
      const start=spill?Math.max(.37,Math.min(main,near)-1.78):Math.max(from+.31,main-1.2);
      const stop=spill?Math.min(len-.37,Math.max(main,near)+2.33):Math.min(to-.23,main+1.42);
      for(let t=start;t<stop;t+=.652){
        const p=along(t,side);
        project('basalt',p,axis,.604,.24,.022,0x706b61);
        for(const s of both)project(snow?'granite':'weatheredStone',along(t,side+s*.158),axis,.627,.074,.034,0xad9474);
        if(Math.abs(t-near)<1.1)for(const d of [-.212,0,.212])project('iron',along(t+d,side),axis,.051,.339,.04,0x887263);
      }
    }
  }
  const floor=layout.surfaces.find(t=>t.elevation.kind==='flat'&&Math.abs(t.elevation.y-at.y)<.01&&
    inRing(t.outline,pose(at,yaw,0,1.65)));
  // 跨入街心的仅有与铺地齐平的短引槽、磨损踏石或靠船垫木，随转角改变宽度和方向。
  if(floor&&!track) {
    const marks=['fork','rake','slot'].includes(j.shape);
    const size=marks?.62:.71;
    const slope=['stoop','kink','fold'].includes(j.shape)?.77:marks?.29:.07;
    const leg=(i)=>pose(at,yaw,-j.side*slope*(i<4?.09*i*i:1.44+(i-4)*.56),.2+i*size);
    const n=3+j.phase%5;
    const apron=bed.piece('fixture','street/approach/'+j.owner,q=>{
      for(let i=0;i<n;i++){
        const p=leg(i),b=leg(i+1),theta=Math.atan2(b.x-p.x,b.z-p.z);
        const run=span(p,b),w=marks?1.05:(1-i*.061)*2.61;
        const mid={x:(p.x+b.x)/2,z:(p.z+b.z)/2};
        if(!both.every(t=>both.every(u=>inRing(floor.outline,pose(mid,theta,w*t/2,run*u/2)))))break;
        if(layout.lots.some(l=>l.owner!==j.owner&&inRing(l.footprint,mid)))break;
        q.withTransform({...mid,yaw:theta,y:at.y},()=>{
          if(marks){
            q.box(wood?'darkWood':'slate',0,.01,0,w*.79,.036,run-.014);
            for(const t of both)q.box(lip,t*w*.43,.033,0,.108,.054,run-.018);
            if(i%3===0)for(const t of [-1,0,1])q.box('iron',0,.037,t*.18,w*.83,.036,.073);
          }else{
            const parts=i%2?3:2;
            for(let t=0;t<parts;t++)q.box(wood?'darkWood':garden?'weatheredStone':lip,
              ((t+.5)/parts-.5)*w,.009,0,w/parts-.047,.054,run-.039,0,0,0,t%2?0x9c8971:0xb6a288);
          }
        });
      }
    });
    if(apron)apron.userData.bridgeSupport=floor.id;
  }
  // 街角的第二道工序。工人所在的端头独占 86 cm，器具与座凳置于另一端。
  for(const [i,bay] of j.rim.entries()){
    const {at:p,w,d,yaw}=bay;
    const helper=j.hands.slice(2).find(h=>span(h.at,p)<w*.5&&Math.abs(h.at.y-p.y)<.01);
    const dir=helper&&((helper.at.x-p.x)*Math.cos(yaw)-(helper.at.z-p.z)*Math.sin(yaw))<0?-1:1;
    const width=w-(helper?.96:.04),shift=helper?-dir*.48:0;
    const node=bed.piece('fixture','street/corner/'+j.owner+'/'+i,q=>q.withTransform(
      {...p,yaw,scale:[width/2.48,1,d/1.32]},()=>{
        q.withTransform({x:shift*2.48/width},()=>{
          q.contact(0,.017,0,2.49,1.29);
          if(i===0){
            if(j.bank?.use==='winch')consignment(q,j,0,0,0,.96,0);
            else finishingBench(q,j,lod);
            return;
          }
          const goods=(x,y,z,r,n)=>consignment(q,j,x,y,z,r,n);
          if(form==='L15'&&j.job==='drill'){
            oreBalance(q,false);
          }else if(form==='L15'&&j.job==='scale'){
            for(const t of both){
              q.box('iron',0,.063,t*.414,2.431,.121,.094);
              for(const s of both)q.ring('iron',s*.613,.358,t*.445,.205,.061);
              q.box('wood',0,.712,t*.403,1.824,.438,.114,-t*.259);
              q.box('wood',t*.897,.712,0,.12,.438,.789,0,0,t*.194);
            }
            q.box('rivetSteel',0,.476,0,1.764,.141,.843);
            goods(-.441,.553,0,.781,0);
          }else if(form==='L06'&&j.job==='bind'&&j.shape!=='court'){
            // 书车对面用校样桌，保留装订工具，避免同一条街同时出现两辆书车。
            finishingBench(q,{...j,job:'reading'},lod);
          }else if(form==='L10'&&j.job==='oars'||form==='L03'&&j.job==='hoist'&&j.shape==='kink'){
            hullCradle(q,false);
          }else if(form==='L12'&&j.job==='winch'||form==='L02'&&j.job==='wheel'||form==='L16'&&j.job==='scale'){
            handCart(q,j);
          }else if(form==='L02'&&j.job==='mill'){
            for(const t of both){
              q.box('granite',0,.32,t*.394,2.237,.632,.154);
              q.box('wood',t*1.06,.32,0,.121,.636,.862);
            }
            q.box('water',0,.482,0,2.116,.141,.735);
            q.rod('wood',[-1.046,.51,-.24],[1.191,1.15,.48],.068);
          }else if(form==='L09'&&j.job==='tea'){
            for(const t of both)q.box('darkWood',t*.797,.293,0,.176,.584,.943);
            q.box('wood',0,.609,0,2.389,.101,.866);
            q.ball('bronze',-.59,.93,0,.372,.283,.369);
            q.ring('darkWood',-.591,1.157,0,.264,.04);
            q.rod('brass',[-.307,.921,0],[.061,1.249,.09],.061);
            for(const t of both)q.cylinder('plaster',.719,.816,t*.216,.157,.091,.287,8);
          }else if(wet){
            for(let n=0;n<3;n++){
              const z=-.42+n*.397,y=.129+n*.097;
              q.box('wood',0,y/2,z,2.41,y,.387);
              for(const dir of both)q.box('iron',dir*.87,y+.014,z,.078,.04,.387);
            }
            for(const t of both){
              q.cylinder('darkWood',t*1.02,.431,-.33,.121,.156,.902,8);
              q.ring('thatch',t*1.02,.674,-.33,.146,.033,Math.PI/2);
            }
            if(j.job==='hull'||j.job==='oars'||j.job==='ferry'){
              for(const s of both)for(const t of both)
                q.rod('wood',[s*.68,.31,t*.31],[s*.68,.96,-t*.41],.063);
              q.rod('bamboo',[-1.14,.868,.03],[1.16,.93,.09],.081);
              goods(-.17,.32,.21,.63,2);
            }else{
              goods(-.53,.34,.128,1,1);
              goods(.39,.26,-.11,.89,2);
            }
          }else if(mine||form==='L05'){
            q.box('granite',-.42,.24,.05,1.32,.48,1.06);
            q.box('iron',-.42,.51,.05,1.42,.114,1.13);
            if(form==='L05'){
              q.box('water',-.41,.61,.041,1.19,.091,.81);
              for(const t of both)q.box('bronze',-.42,.641,t*.44,1.37,.177,.091);
              q.rod('iron',[-.96,.78,.42],[.51,.58,-.31],.046);
            }else{
              for(let n=-1;n<=1;n++)q.ball(n?'strataRock':'copper',-.42+n*.411,.672,0,.201,.132,.194);
            }
            goods(.68,.026,.138,1.07,0);
          }else if(garden||form==='L14'){
            for(const t of both){
              const h=t===1?.63:.32;
              q.box('cedarWood',t*.581,h/2,.017,1.16,h,1.16);
              q.box('bamboo',t*.581,h,.017,1.171,.086,1.21);
              goods(t*.581,h+.05,.016,1.11,t);
            }
          }else{
            for(const t of both)q.box(toe,t*.86,.247,0,.24,.494,.84);
            q.box('wood',0,.524,0,2.376,.123,.913);
            q.box(lip,0,.241,-.48,2.41,.18,.183);
            goods(.52,.594,.041,.949,2);
            if(form==='L06')goods(-.44,.618,-.127,1.07,1);
            if(snow)q.box('snow',-.581,.637,.02,.854,.131,.781);
          }
        });
      }));
    if(node)node.userData.bridgeSupport=bay.surface;
  }
  // 房角在镜头侧的低台脚。中段退入产权内，给所有可点击的门牌留足 2.5 米。
  for(const hand of j.hands)k.contact(hand.at.x,hand.at.y+.053,hand.at.z,.84,.51);
  for(const bay of j.fore)loadingCourt(k,bed,bay,j,lod);
  if(snow&&j.job==='kiln'&&j.rim.length){
    // 出窑区的地槽与雪橇滑木嵌在地面，只沿预留工位铺设。手泵和盛水台单件让视。
    const bay=j.rim[0];
    if(bay.surface===layout.spawn.surface)k.withTransform({...bay.at,yaw:bay.yaw},()=>{
      const length=bay.w*.946;
      k.box('basalt',0,.049,0,length,.098,bay.d*.841);
      k.box('water',0,.103,0,length*.916,.034,bay.d*.657);
      for(const t of both){
        k.box('weatheredStone',t*length*.473,.139,0,length*.056,.226,bay.d*.88);
        k.box('darkWood',0,.138,t*.39*bay.d,length,.227,bay.d*.127);
        for(const u of both)k.box('iron',u*length*.327,.175,t*.39*bay.d,.09,.243,bay.d*.149);
        for(let n=0;n<3;n++)k.ball('snow',length*(.26+n*.072)*t,.251,t*bay.d*.394,.132,.078+n*.023,.108);
      }
      for(let n=-1;n<=1;n++)k.box('iron',n*.121,.151,0,.058,.073,bay.d*.759);
    });
  }
  for(const lot of layout.lots){
    if(lot.service||lot.facade.edge!==2||lot.footprint.length!==4||j.fore.some(x=>x.owner===lot.owner))continue;
    const [a,b]=lot.footprint.slice(2),w=span(a,b),yaw=lot.yaw,base=lot.base.y;
    const center={x:(a.x+b.x)*.5,z:(a.z+b.z)*.5},side=visible(center);
    if(side.z<-.4||side.z>10||Math.abs(side.x)>12||Math.abs(base-v.at.y)>2.1)continue;
    if(form==='L04'||form==='L11'||form==='L06')continue;
    const salt=stableCode([lot.owner,j.phase]);
    const sign=side.x*Math.cos(yaw-v.angle)<0?1:-1;
    const radius=w*.5-(lot.door?1.33:.25);
    if(radius<.68)continue;
    const width=Math.min(radius,1.54+salt%5*.26),u=(w/2-width/2-.052)*sign;
    const p=pose(center,yaw,u,-.39),pos=visible(p);
    if(Math.abs(pos.x)<2.02||pos.z>8.45)continue;
    bed.piece('fixture','street/sill/'+lot.owner,q=>q.withTransform({...p,y:base,yaw},()=>{
      q.box(toe,0,.108,0,width,.246,.749);
      q.box(lip,0,.26,0,width+.05,.109,.815);
      if(garden&&j.job==='potions'){
        for(let n=0;n<3;n++){
          const x=width*(n-1)*.281,h=.229+((n+salt)%3)*.078;
          q.ball(n%2?'lacquer':'copperPatina',x,.365+h,.013,.195,h,.162);
          q.cylinder('brass',x,.364+h*2,.013,.067,.058,.172,7);
        }
      }else if(!mine&&!wet&&form!=='L05'&&salt%3===0&&(!garden||j.job==='greens')){
        q.box('mud',0,.362,0,width-.135,.113,.644);
        for(let n=0;n<3;n++){
          const x=width*(n-1)*.291;
          q.ball(snow?'snow':'leaf',x,.493,.072,width*.205,.22+(n+salt)%3*.099,.289,0xbada95);
          if(lod===2&&!snow)q.ball('plaster',x+.05,.781,.141,.116,.095,.086,n%2?0xe08d78:0xffda89);
        }
      }else{
        consignment(q,j,sign*width*.16,.316,0,Math.min(1,width*.69),salt);
        if(width>1.72)consignment(q,j,-sign*width*.274,.316,0,.73,salt+2);
      }
    }));
  }
  // 悬边以短弧、斜撑、踏步和脚桩接回地床。两端都查实地净宽，不在桥腹或门前封路。
  const slab=layout.surfaces.find(o=>o.id===layout.spawn.surface);
  if(!slab||slab.elevation.kind!=='flat')return;
  if(j.pocket)streetRecess(k,bed,j,lod);
  if(j.bank)bankWorks(k,bed,j,lod);
  if(j.ramp){
    // 引道两侧贴着新切口砌毛石墙，墙头向街心收低。近中线只露一层压顶石。
    const {at,yaw,reach,inner,outer}=j.ramp;
    const len=Math.hypot(reach,outer-inner),n=Math.ceil(len/.845);
    for(const t of both){
      const turn=yaw+Math.atan2((inner-outer)*t,reach);
      for(let i=0;i<n;i++){
        const p=pose(pose(at,yaw,t*outer,0),turn,0,(i+.5)*len/n);
        const height=Math.max(.61,at.y-ground(p)+.37);
        const lip=Math.abs(visible(p).x)<1.45?.082:.16+.36*(1-i/n);
        k.withTransform({...p,y:at.y,yaw:turn},()=>{
          k.box('basalt',0,(lip-height)/2,0,.346,height+lip,len/n+.027);
          k.box('granite',0,lip,0,.383,.116,len/n-.011);
          if(lip>.36)k.box('iron',0,lip-.107,0,.37,.069,len/n+.013);
        });
      }
    }
  }
  const edge=slab.outline,y=slab.elevation.y;
  let shoulder=false;
  for(const [i,p] of edge.entries()){
    const b=edge[(i+1)%edge.length],length=span(p,b),yaw=Math.atan2(p.z-b.z,b.x-p.x);
    if(length<1.07)continue;
    const n=Math.ceil(length/1.47),w=length/n;
    for(let t=0;t<n;t++){
      const lipAt=pose(p,yaw,(t+.5)*w,0),q=visible(lipAt);
      if(j.pocket&&span(j.pocket.at,lipAt)<Math.hypot(j.pocket.w*.5,j.pocket.d)+.25)continue;
      if(j.bank&&span(j.bank.at,lipAt)<Math.hypot(j.bank.w*.5,j.bank.d)+.25)continue;
      if(q.z< -2.43||q.z>9||Math.abs(q.x)>11.2)continue;
      const probe=pose(lipAt,yaw,0,-.745);
      if(clearance(probe)<.47||!both.every(s=>clearance(pose(probe,yaw,w*.45*s,0))>.34))continue;
      const low=wet?Math.max(ground(probe),waterAt(probe)):ground(probe);
      const drop=y-low,seed=stableCode([j.phase,i,t]);
      if(drop<.22)continue;
      const depth=Math.min(drop,wet?1.22:1.71);
      k.withTransform({...lipAt,y,yaw},()=>{
        const plant=j.job==='seedlings',moor=form==='L07'&&j.job==='cable'&&!j.bank;
        const thaw=snow&&j.job==='kiln';
        if(!shoulder&&(plant||moor||thaw)&&Math.abs(q.x)>2.45&&Math.abs(q.x)<7.4&&q.z>-.38&&q.z<5.55&&
          (!thaw||q.x<0)&&!j.rim.some(r=>span(r.at,probe)<1.26+r.w*.5)){
          shoulder=true;
          k.box(toe,0,-drop*.51,-.46,w*.969,drop+.12,.914);
          k.box(lip,0,.06,-.457,w,.146,.956);
          if(plant){
            k.box('mud',0,.261,-.536,w*.94,.314,.723);
            for(let i=-2;i<=2;i++){
              const x=i*w*.181,h=.884+.26*Math.cos(i*3.52);
              k.rod('leaf',[x,.381,-.526],[x*.84,h,-.431],.038);
              for(const t of both)k.ball('leaf',x+.065*t,h+t*.108,-.49+t*.067,.137,.16,.133,t>0?0xaed362:0x91b184);
            }
          }else if(moor){
            k.cylinder('iron',0,.509,-.488,.251,.289,.839,9);
            for(let i=0;i<4;i++)k.ring('thatch',0,.353+.129*i,-.487,.313,.071,Math.PI/2);
            k.rod('wood',[-.43,1.012,-.487],[.438,1.012,-.487],.06);
          }else{
            for(let i=0;i<3;i++)k.rod('bark',[-.457,.26+.174*i,-.471],[.461,.26+.174*i,-.471],.111);
            k.box('snow',0,.732,-.467,.984,.167,.449);
          }
          return;
        }
        if(wet){
          const run=.564+(seed%5)*.102;
          k.box('darkWood',0,-.193,-run*.5,w-.021,.223,run);
          k.rod('wood',[0,-depth*.87,-.04],[0,-.24,-run],.097);
          k.cylinder('darkWood',0,-drop/2+.09,-run*.86,.142,.166,drop+.59,8);
          k.ring('thatch',0,.109,-run*.86,.161,.04,Math.PI/2);
          if(seed%3===1){
            for(const sign of both)k.box('wood',sign*w*.37,-depth*.5,-run,.086,depth+.11,.085);
            for(let h=.24;h<depth;h+=.29)k.box('wood',0,-h,-run,w*.81,.087,.148);
          }
        }else{
          const steps=seed%3===0?3:2;
          for(let n=0;n<steps;n++){
            const h=depth*n/steps,reach=.33+n*.376;
            k.box(toe,0,-(drop+h+.33)/2,-reach,w+.02,drop-h+.33,.419);
            k.box(lip,0,-h,-reach,w-.034,.103,.461);
          }
          if(garden||seed%3===1)for(let t=-1;t<2;t++)
            k.ball(snow?'snow':'leaf',w*.289*t,-depth*.32,-.794,.317,.257,.271,0xc1cb94);
          if(mine&&drop>1)for(const s of both)k.rod('iron',[.37*s*w,-.2,-.48],[0,-depth,-.64],.064);
        }
      });
    }
  }
}

// 兼容未存街口方案的旧布局。直接从工棚门槛投到所在的同高街面。
// 临街房屋的一进退出作装卸场，低台作为屋基的一部分。高架、棚梢和车辆单件让视。
// 只在有实地的位置砌石，湿岸由桩和斜撑把错开的前后两段接回水线下。
function loadingCourt(k,bed,bay,j,lod){
  const {at,yaw,w,d,style,dir:a,owner}=bay;
  const wet=bed.water!==null,mine=['L05','L13','L15'].includes(j.form),snow=j.form==='L11';
  const green=['L04','L09','L14'].includes(j.form);
  const wooded=wet||j.form==='L06'||j.form==='L14'||j.form==='L01';
  const side=mine?'basalt':wooded?'darkWood':'weatheredStone';
  const trim=mine?'rivetSteel':snow?'snowSlush':wooded?'cedarWood':'copingStone';
  const deck=wet?'boardwalk':mine?'weatheredStone':green?'cedarWood':snow?'snowSlush':'granite';
  const point=(x,z)=>({x:at.x+Math.cos(yaw)*x+Math.sin(yaw)*z,z:at.z-Math.sin(yaw)*x+Math.cos(yaw)*z});
  const size=Math.min(w/5.7,d/2.1,1.2),salt=stableCode([owner,j.phase]);
  const view=bed.layout.views[0],cs=Math.cos(view.angle),sn=Math.sin(view.angle);
  const across=(x,z)=>{const p=point(x,z);return cs*(p.x-view.at.x)-sn*(p.z-view.at.z);};
  const hands=j.hands.some(h=>span(h.at,point(a*(w*.5-.73),-1.06))<.18);
  const pad=(x,z,width,depth,top)=>{
    const base=Math.max(.74,at.y-bed.at(point(x,z))+.38);
    if(wet){
      for(const t of both){
        const y=at.y-bed.at(point(x+t*width*.313,z))+.29,h=Math.max(.76,y);
        k.cylinder('darkWood',x+t*width*.313,(top-h)*.5,z,.132,.159,h+top,8);
        k.rod('darkWood',[x+t*width*.313,-.82,z],[x,top-.098,z+depth*.31],.079);
      }
      k.box(side,x,top-.218,z,width,.21,depth);
    }else k.box(side,x,(top-base)*.5-.09,z,width,base+top-.12,depth);
    k.box(deck,x,top-.084,z,width,.17,depth);
    k.box(trim,x,top-.047,z+depth*.5-.043,width,.126,.109);
  };
  k.withTransform({...at,yaw},()=>{
    // 把半进庭院留给一道完整工序。水巷退成斜坞，陆路的车行口向外降级，
    // 茶寮、笔墨铺和灯市只砌一端，另一端露出原有的地坡或桩脚。
    const slip=j.form==='L08'&&j.job==='ferry'||j.form==='L03'&&j.job==='hoist'&&j.fore[0]===bay;
    const hitch=j.form==='L01'&&['scale','press'].includes(j.job);
    const landing=j.form==='L02'||j.form==='L16'||slip;
    const open=j.job==='tea'||j.job==='ink'||j.job==='lanterns'||j.job==='potions'&&j.shape==='court';
    const n=Math.max(4,Math.ceil(w/1.24)),unit=w/n;
    const dir=Math.abs(across(-w*.5+1.24,-.84))>Math.abs(across(w*.5-1.24,-.84))?-1:1;
    const head=hands&&dir===a&&w>4.46?dir*(w/2-2.807):dir*(w/2-1.279);
    const repair=slip&&Math.abs(across(head,-.84))>2.07&&(!hands||dir!==a||w>4.46);
    for(let i=0;i<n;i++){
      const x=(i+.5)*unit-w*.5,sign=x*a,outer=sign>w*.5-1.41;
      const profile=style==='bow'?Math.sqrt(1-Math.min(1,(x*1.97/w)**2)):
        style==='court'||style==='wharf'?Math.abs(x)*1.87/w:
        style==='steps'||style==='stiles'?Math.round(i*2.4/n)*.44:
        style==='bay'||style==='pontoon'?(i%3?.91:.32):.4+Math.sin(i*.63)*.33;
      const dock=repair&&Math.abs(x-head)<1.216+unit/2;
      const reach=outer&&hands?Math.max(1.68,d*.79):dock?Math.min(d,1.87):
        landing?d*(.96-.489*(.5+dir*x/w)):open?d*(.24+.531*profile):(.45+.545*profile)*d;
      const rise=outer&&hands?.037:dock?.022:landing?-Math.floor((.5+dir*x/w)*3)*.135:open?.021:
        style==='steps'?.083+.084*i:.075+.173*profile;
      pad(x,-reach/2,unit-.014,reach,rise);
      if(outer&&hands)continue;
      if(hitch){
        if(Math.abs(across(x,-.48))<1.61)continue;
        const pin=j.job==='scale';
        k.box(pin?'granite':'wood',x,rise+.463,-.481,.268,.926,.281);
        if(pin){
          k.box('weatheredStone',x,rise+.912,-.48,.359,.144,.38);
          k.ring('iron',x,rise+.657,-.29,.173,.041);
          if(i%2===1)k.rod('thatch',[x,rise+.712,-.302],[x-.396,rise+.021,-.162],.039);
        }else for(const h of [.367,.769])k.box('wood',x,rise+h,-.362,unit+.059,.144,.117);
        continue;
      }
      if(landing||open){
        if(dock)continue;
        if(j.job==='tea'||j.job==='ink'){
          k.box('basalt',x,rise+.018,-reach*.5,unit,.054,reach*.62);
          for(const t of both)k.box('weatheredStone',x+unit*.372*t,rise+.132,-reach*.5,.111,.23,reach);
          if(i%3===0)for(let m=-1;m<2;m++)k.box('iron',x,rise+.182,-reach*(.51+m*.18),unit*.76,.074,.074);
        }else if(landing&&i===0){
          k.box('iron',x,rise+.216,-.453,.177,.481,.183);
          k.ring('iron',x,rise+.482,-.42,.133,.047);
        }
        continue;
      }
      if((style==='steps'||style==='stiles'||style==='bay')&&Math.abs(x)<1.74){
        for(let s=0;s<3;s++)k.box(trim,x,rise+.067+s*.112,-reach*(.37+s*.213),unit-.023,.127,reach*.24);
      }else if(j.form==='L06'){
        if((i+salt)%4===0||Math.abs(across(x,-.57))<1.69)continue;
        const z=-Math.min(.68,reach*.46),h=rise+(i%2?.317:.124);
        for(const t of both)k.box('darkWood',x+unit*.329*t,(h+rise)*.5,z,.089,h-rise,.56);
        k.box('wood',x,h,z,unit-.038,.095,.682);
        if(j.job==='ink'&&i%2===0){
          k.cylinder('obsidian',x,h+.235,z,.214,.274,.404,8);
          k.rod('bamboo',[x,h+.392,z],[x+.161,h+.903,z+.179],.034);
        }else if(j.shape==='court'){
          for(let t=-1;t<=1;t++){
            const u=x+t*unit*.223;
            k.rod('parchment',[u,h+.151,z-.261],[u,h+.151,z+.273],.101);
            k.box('velvet',u,h+.229,z,.181,.06,.09,0,0,0,aprons[(i+t+8)%8]);
          }
        }else consignment(k,j,x,h+.049,z,.706,i);
      }else if(j.form==='L09'&&j.job==='potions'){
        const z=-reach*.5;
        if(Math.abs(across(x,z))<1.52||i%4===1)continue;
        if(j.shape==='court'){
          k.cylinder('thatch',x,rise+.181,z,.413,.341,.344,9);
          k.ring('bamboo',x,rise+.353,z,.421,.043,Math.PI/2);
          for(let n=0;n<7;n++)k.ball('velvet',x+.236*Math.sin(n*1.03),rise+.384+(n%3)*.061,
            z+.21*Math.cos(n*1.03),.124,.129,.128,n%2?0xdc5739:0xeeb75a);
        }else{
          const h=.26+(i%3)*.126;
          k.ball(i%2?'lacquer':'copperPatina',x,rise+h,z,.281,h,.26);
          k.cylinder('bamboo',x,rise+2*h,z,.118,.109,.175,9);
          k.ring('brass',x,rise+h,z,.29,.039,Math.PI/2);
        }
      }else if(j.form==='L09'&&j.job==='tea'){
        if(i%3===1||Math.abs(across(x,-.59))<1.49)continue;
        const z=-Math.min(reach*.57,.88);
        k.cylinder('bamboo',x,rise+.149,z,.421,.404,.268,10);
        k.ring('thatch',x,rise+.292,z,.419,.046,Math.PI/2);
        for(let t=-1;t<=1;t++)k.ball('leaf',x+t*.171,rise+.269,z+.083*t,.213,.119,.177,0x96aa66);
      }else if(green&&(i+salt)%3===0&&w>3.6){
        const beam=green&&j.form==='L14'?'bamboo':'cedarWood';
        k.box(beam,x,rise+.114,-reach/2,unit*.79,.229,reach*.83);
        k.box(beam,x,rise+.25,-reach/2,unit*.85,.081,reach*.92);
        if(Math.abs(across(x,-.64))>1.87)consignment(k,j,x,rise+.314,-reach/2,.74,i);
      }else if(green&&style!=='garden'){
        if(i%3!==1){
          k.box('bamboo',x,rise+.163,-reach*.34,unit-.068,.214,.61);
          k.box('mud',x,rise+.248,-reach*.34,unit-.097,.062,.51);
          for(const t of both)k.ball('leaf',x+t*.172,rise+.392,-reach*.365,.234,.241,.211,0x88b474);
        }
      }else if(green||snow||!mine&&!wet&&(style==='garden'||i%4===1)){
        const z=-Math.min(reach-.24,.77);
        k.box(trim,x,rise+.096,z,unit-.055,.193,.75);
        k.box('mud',x,rise+.19,z,unit-.149,.051,.61);
        for(let t=-1;t<=1;t++){
          const u=x+t*unit*.278;
          k.ball(snow?'snow':'leaf',u,rise+.34,z+Math.sin(i+t)*.076,.231,.15+.048*((i+t+3)%4),.233,
            snow?0xebf1fe:green?0xa6d26d:0x8caa74);
          if(lod===2&&green)k.ball('velvet',u,rise+.51,z+.074,.092,.091,.092,t%2?0xf8a357:0xf1d48e);
        }
      }else if(Math.abs(across(x,-.64))>1.86){
        if(wet){
          if(i%3===salt%3){
            k.cylinder('darkWood',x,rise+.249,-.49,.117,.14,.496,8);
            k.ring('thatch',x,rise+.28,-.49,.158,.041,Math.PI/2);
            k.ring('iron',x,rise+.431,-.49,.137,.042,Math.PI/2);
          }else if(i%2)consignment(k,j,x,rise+.01,-.65,.69,i);
        }else if(mine){
          k.box('iron',x,rise+.117,-.51,unit-.02,.219,.733);
          for(const t of both)k.ball(t===1?'strataRock':'copper',x+t*.174,rise+.25,-.52,.244,.178,.164);
        }else consignment(k,j,x,rise,-.593,.715,i);
      }
    }
    const sign=hands?-a:a;
    const workX=sign*(w/2-1.21),edge=-Math.min(1.46,d*.66);
    if(repair){
      k.withTransform({x:head,y:.032,z:-.847,yaw:.186*dir,scale:Math.min(.968,w*.209,d*.528)},()=>hullCradle(k,false));
    }else if(!open&&!landing&&!hitch&&Math.abs(across(workX,edge))>2.46){
      if(wet&&['pontoon','bow'].includes(style)){
        // 舷板按肋骨长短收尖，船身斜压在修船架上。
        k.withTransform({x:workX-sign*.34,z:edge,y:.35,yaw:.093*sign,scale:size},()=>{
          for(let i=-3;i<=3;i++){
            const z=.47-.038*i*i,x=i*.387;
            k.box('wood',x,.21,0,.386,.28,z*2);
            for(const s of both)k.box(i%2?'darkWood':'cedarWood',x,.371+i*i*.028,s*z,.421,.325,.11,
              -.19*s,.174*i*s,.017*i);
          }
          for(const t of both)k.box('bamboo',t*.562,.473,0,.17,.132,.83);
          k.rod('bamboo',[-1.42,.629,.35],[1.21,.548,-.36],.061);
        });
      }else if(!green&&!snow&&j.form!=='L06'){
        k.box(trim,workX,.292,edge,1.78,.275,.919);
        for(const t of both)consignment(k,j,workX+t*.395,.428,edge,.779,salt+t);
      }
    }
  });
  // 边角留一根吊臂、货门或高低相接的筛架。矮台和货件各自退让。
  const u=a*(w/2-.87),v=-Math.min(d-.24,1.62);
  if(Math.abs(across(u,v))<3.31||!lod||j.form==='L01'&&j.job==='press')return;
  bed.piece('fixture','street/freight/'+owner,q=>q.withTransform({...point(u,v),y:at.y,yaw,scale:size},()=>{
    if(wet||mine){
      q.box(side,0,1.41,0,.206,2.781,.225);
      q.box(trim,0,.31,0,.401,.62,.394);
      q.rod(side,[0,2.57,0],[-1.55*a,2.31,.09],.104);
      q.rod(side,[0,1.52,0],[-.91*a,2.4,.06],.075);
      q.ring('brass',-1.39*a,2.26,.1,.168,.042);
      q.rod(wet?'thatch':'iron',[-1.39*a,2.18,.1],[-1.39*a,1.27,.1],.039);
      q.ring('iron',-1.39*a,1.22,.1,.114,.042);
    }else if(j.form==='L04'&&j.job==='lanterns'){
      for(const t of both)q.box('wood',(-.55+t*.683)*a,.927,0,.124,1.85,.139);
      for(const t of both)q.box('clayRoofTile',-.55*a,1.938,t*.338,1.978,.124,.829,t*.416);
      for(let i=0;i<3;i++)q.add('lantern',{x:(.072-.603*i)*a,y:1.796,z:.234,scale:.613,lights:false});
    }else if(j.form==='L06'){
      q.box('wood',-.62*a,.51,0,1.751,.856,.641);
      for(let i=0;i<3;i++)consignment(q,j,(i*.51-.96)*a,.942,0,.732,i);
      q.box('darkWood',.133*a,1.07,0,.17,2.14,.161);
      q.box('velvet',-.5*a,1.73,0,1.204,.681,.091,0,0,0,aprons[j.dye]);
    }else{
      for(const s of both)q.box('darkWood',(-.61+s*.731)*a,.816,0,.136,1.631,.171);
      for(let n=0;n<2;n++){
        q.box('wood',-.61*a,.698+n*.644,0,1.62,.091,.671);
        for(const t of both)consignment(q,j,(-.621+t*.387)*a,.75+n*.644,0,.738,n+t);
      }
    }
  }));
}

// 作业口的宽深与坡脚均取自生成器。这里只搭非通行的设备和靠岸构件，
// 行人的桥面、台地、岸壁和入口均由 terrainSkin 按同一条新轮廓生成。
function bankWorks(k,bed,j,lod){
  const {at,yaw,w,d,profile,use}=j.bank;
  const cs=Math.cos(yaw),sn=Math.sin(yaw);
  const world=(x,z)=>({x:at.x+x*cs+z*sn,z:at.z-x*sn+z*cs});
  const drop=(x,z)=>Math.max(.52,at.y-bed.at(world(x,z))+.24);
  const box=(m,x,y,z,b,h,l)=>k.box(m,x,y,z,b,h,l);
  const half=w*.5;
  if(use==='cut'||use==='shaft'||use==='siding'||use==='bed'){
    const ledge=use==='bed',stone=ledge?'mossJoint':use==='cut'?'basalt':'mornhallCutRock';
    for(const [i,a] of profile.entries()){
      const b=profile[i+1];
      if(!b)break;
      const length=span(a,b),n=Math.ceil(length/.95),angle=Math.atan2(a.z-b.z,b.x-a.x);
      for(let m=0;m<n;m++){
        const t=(m+.5)/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
        const h=Math.max(.54,at.y-bed.at({x,z})+.29);
        k.withTransform({x,y:at.y,z,yaw:angle},()=>{
          box(stone,0,-h*.5,-.14,length/n+.077,h+.07,.42);
          box(ledge?'mud':'granite',0,.04,-.156,length/n-.009,.16,.47);
          if(ledge){
            for(const v of [-.2,0,.2])k.rod('leaf',[v,.083,-.18],[v+.064,.46+v,-.169],.052);
          }else if((m+i)%2===0){
            box('darkWood',0,-h*.49,-.392,.166,h+.15,.21);
            box('rivetSteel',0,-.15,-.414,.196,.116,.25);
          }
        });
      }
    }
    if(use==='siding'&&w>3.4&&d>1.4){
      // 空斗车侧卸进弯外的低泊位，轮下短轨止于挡木，不贯穿回转车道。
      k.withTransform({...at,yaw},()=>{
        const length=Math.min(3.95,w*.67);
        for(const s of both){
          const x=s*length*.419,h=drop(x,d*.57);
          box('basalt',x,-h*.5-.17,d*.57,.44,h,1.32);
          box('darkWood',x,-.284,d*.57,.29,.216,1.45);
          box('iron',0,-.133,d*.57+s*.418,length,.122,.123);
          box('wood',x,.022,d*.57,.19,.26,1.23);
        }
        k.withTransform({x:-.16,y:-.074,z:d*.57},()=>{
          for(const s of both){
            for(const t of both)spokeWheel(k,s*.58,.26,t*.415,.254,true);
            k.box('rust',0,.762,s*.401,1.66,.551,.116,s*.29);
            box('iron',s*.79,.759,0,.094,.54,.791);
          }
          box('darkWood',0,.504,0,1.71,.114,.77);
        });
      });
    }
    return;
  }
  k.withTransform({...at,yaw},()=>{
    const slip=use==='slip',hoist=use==='wharf';
    const sink=slip?Math.min(.79,d*.47):hoist?.42:.16;
    for(const s of both){
      const x=s*(half-.149),h=drop(x,.11);
      box('darkWood',x,-h*.5,.11,.219,h+.21,.218);
      k.rod('wood',[x,-h*.77,.11],[x,-.186,d],.095);
      box('iron',x,-.209,.11,.242,.129,.243);
      box('darkWood',x,-.258,d*.5,.19,.291,d+.26);
    }
    box('darkWood',0,-.247,d-.064,w+.23,.29,.276);
    if(slip||hoist){
      const shift=Math.min(.85,w*.26);
      for(const t of both){
        k.rod('cedarWood',[t*shift,-sink,.05],[t*shift,-.054,d+.02],.103);
        k.rod('iron',[t*shift,-sink+.073,.05],[t*shift,.016,d+.02],.044);
      }
      const steps=Math.ceil(d/.325);
      for(let i=0;i<steps;i++){
        const f=(i+.5)/steps,h=-sink*(1-f)-.093;
        if(i%2===0)box('darkWood',0,h-.051,f*d,shift*2+.45,.137,.142);
        if(half-shift>.55)box('wood',-(half+shift)*.5,h+.09,f*d,half-shift-.17,.121,d/steps-.02);
      }
      if(hoist){
        for(const t of both)k.rod('thatch',[t*shift,-sink,.121],[t*shift,.077,d],.039);
      }else{
        for(const s of both)for(let i=0;i<3;i++)
          k.ring('iron',s*shift,.024-i*.059,d-.09-i*.058,.127,.027,0,Math.PI/2);
      }
    }else{
      // 贴桥一侧为翻板，另一侧卷轮与它共用横梁。
      const n=Math.ceil(d/.269);
      for(let i=0;i<n;i++)
        box('wood',0,-.097-sink*(1-i/n),(i+.5)*d/n,w-.151,.139,d/n-.016);
      box('iron',0,-.013,d-.051,w-.129,.064,.123);
      k.withTransform({x:-w*.21,y:-.095,z:d*.53,yaw:Math.PI/2,scale:Math.min(.79,d*.395,w*.209)},()=>{
        finishingBench(k,j,lod);
      });
      for(const t of both)k.rod('wood',[w*.22+t*w*.093,-.14,.12],[w*.22+t*w*.093,.038,d],.067);
    }
  });
}

// 按规则层实切的凹口收边。堤岸插入泊位，采坑落矿斗，林地在两段高差之间栽种。
// 屋前留出的进深与凹口方向相反，一处是收货台，一处是装车、放船或分检的下一级。
function streetRecess(k,bed,j,lod){
  const {at,yaw,w,d,profile}=j.pocket;
  const wet=bed.water!==null,form=j.form,mine=['L05','L13','L15'].includes(form);
  const cold=form==='L11',grain=['L04','L14'].includes(form),garden=grain||form==='L09';
  const body=wet?'darkWood':mine?'mornhallCutRock':cold?'granite':garden?'moss':'weatheredStone';
  const edge=wet?'wood':garden?'bamboo':cold?'snowSlush':mine?'iron':'granite';
  const view=bed.layout.views[0],c=Math.cos(view.angle),s=Math.sin(view.angle);
  function local(u,v){
    const x=at.x+u*Math.cos(yaw)+v*Math.sin(yaw),z=at.z-u*Math.sin(yaw)+v*Math.cos(yaw);
    return {x,z,across:(x-view.at.x)*c-(z-view.at.z)*s};
  }
  const lines=[[-.5,0],...profile,[.5,0]];
  function reach(t){
    for(let i=1;i<lines.length;i++){
      const [a,h]=lines[i-1],[b,v]=lines[i];
      if(b>a&&t>=a&&t<=b)return d*(h+(v-h)*(t-a)/(b-a));
    }
    return 0;
  }
  const sections=Math.max(8,Math.ceil(w/.382)),step=w/sections;
  const sign=Math.abs(local(-w*.386,0).across)>Math.abs(local(w*.386,0).across)?-1:1;
  const ferry=wet&&['ferry','scale','hoist'].includes(j.job)&&['L02','L08','L16'].includes(form);
  const piers=wet&&(['fork','cove','slot'].includes(j.shape)||ferry);
  const stairs=form==='L06'&&j.job==='ink'||form==='L02'&&['wheel','mill'].includes(j.job);
  const bank=form==='L09'&&(j.job==='potions'||j.job==='tea')||form==='L04'&&j.job==='lanterns';
  const guide=[];
  k.withTransform({...at,yaw},()=>{
    // 原轮廓的相邻截面按短边搭接。近街一侧用折线压边，外侧保留不同深度的踏级。
    for(let i=0;i<sections;i++){
      const t=(i+.5)/sections-.5,x=t*w,z=reach(t);
      const drop=Math.max(.322,at.y-bed.at(local(x,z*.5))+.136);
      if(stairs||bank){
        if(z<.09)continue;
        if(stairs){
          const count=Math.max(1,Math.min(5,Math.floor(drop/.18),Math.round(z/.331)));
          for(let u=0;u<count;u++){
            const h=-.177*(count-u);
            k.box(form==='L06'?'granite':'wood',x,(h-drop)/2,(u+.5)*z/count,step+.012,drop+h,z/count+.034);
            k.box(form==='L06'?'weatheredStone':'darkWood',x,h,(u+.5)*z/count,step-.006,.069,z/count+.03);
          }
        }else{
          // 茶地、药坡与灯街留下裸露的下坡口，墙基仅收住两头。
          k.box('moss',x,-drop*.51,z*.86,step+.019,drop+.02,z*.29);
          if(Math.abs(t)>.294&&z>.38){
            const h=.242+.216*Math.sin(i*.774)**2;
            k.box('strataRock',x,-drop*.5,z*.416,step+.031,drop+h,z*.581);
            for(const dir of both)k.rod('leaf',[x,.029,z*.39],[x+.139*dir,h+.193,z*.35],.046);
          }
        }
        continue;
      }
      const channel=piers&&Math.abs(t)<.143;
      const chute=mine&&['chute','winch','ore','hopper'].includes(j.job);
      const offset=channel?-Math.min(drop*.72,.88):wet?-.168:chute?-.211:mine?.094:garden?-.142:-.039;
      if(z<.076)continue;
      if(channel&&(drop>.66||ferry)){
        k.box('darkWood',x,-.283,z-.14,step+.03,.497,.296);
        continue;
      }
      const split=wet&&(j.shape==='rake'||j.form==='L16'&&j.job==='ferry');
      const end=split?z*(.18+.174*Math.cos(i*.617)+i%3*.11):0;
      k.box(body,x,(offset-drop)*.5,(z+end)*.5,step+.009,drop+offset,z-end+.061);
      k.box(mine&&form!=='L05'?'darkWood':edge,x,offset+.017,(z+end)*.5,step-.01,.098,z-end+.052);
      if(mine&&drop>.59&&i%3===1){
        // 骨架落到实坡。向外斜撑的上端略高于承台，挡住板缝中的天光。
        const foot=Math.min(drop,2.33);
        k.box('darkWood',x,-foot*.5,-.104,.133,foot+.214,.189);
        k.rod('castIron',[x,-foot+.083,-.148],[x,.04,-.52],.075);
        k.box('iron',x,-.097,-.216,.219,.139,.673);
        for(const v of [-.215,-foot+.231])k.box('brass',x,v,-.189,.169,.069,.119);
      }
      const h=wet?.039:cold?.145:mine?.086:garden?.204:.168;
      const up=wet?offset+.084:h+.051;
      const out=Math.min(z*.7,1.13);
      if(!wet&&!chute){
        const n=mine?1:Math.max(1,Math.round(z/.526));
        for(let t=0;t<n;t++){
          const y=up*(n-t)/n-(cold||garden?0:.11);
          if(y>.012)k.box(t===n-1?edge:body,x,y*.5,(t+.5)*z/n,step-.014,y,z/n-.009);
        }
      }else if(split&&i%4===2){
        k.cylinder('darkWood',x,-drop*.51,end,.093,.136,drop+.514,8);
        k.ring('thatch',x,.193,end,.151,.047,Math.PI/2);
      }else if(chute&&i%4===1){
        k.box('iron',x,-.076,z*.5,step*.372,.285,z);
        if(z>.646)for(let n=0;n<3;n++)k.ball(n===0?'copper':'strataRock',x-.171+n*.167,
          -.04+.084*(n%2),z*(n+1)*.227,.162,.196,.224);
      }
      if(Math.abs(local(x,out).across)<1.87)continue;
      guide.push({x,z:out,up});
      if(garden&&z>.49&&(i+j.dye)%7<4){
        k.box('mud',x,.274,out,step+.013,.22,.462);
        for(const u of [-.076,.076]){
          const green=grain?'bamboo':'leaf';
          const h=.21+((i+j.dye)%5)*.097;
          k.rod(green,[x,.329,out],[x+u,.384+h,out+u],.041);
          k.ball(green,x+u,.384+h,out+u,.121,.157,.121,i%2?0xc3c65c:0x92ba65);
        }
        if(lod===2&&i%2===1)k.ball('velvet',x,.722,out,.084,.103,.109,i%3?0xf6a951:0xe3cfce);
      }else if(cold&&z>.39){
        k.ball('snow',x,.217,out,.273,.124+Math.sin(i*.394)**2*.14,.31);
      }else if(mine&&!chute&&i%3===1&&z>.559){
        k.box('iron',x,.321,out,.31,.375,.375);
        k.ball('copper',x,.497,out,.154,.087,.136);
      }
    }
    for(let i=1;i<lines.length;i++){
      const [x0,y0]=lines[i-1],[x1,y1]=lines[i],x=(x1+x0)*.5*w,z=(y1+y0)*.5*d;
      const dx=(x1-x0)*w,dz=(y1-y0)*d;
      const span=Math.hypot(dx,dz);
      if(span<.072)continue;
      const h=wet?.091:mine?.206:.179;
      k.box(edge,x,h*.36,z,span+.032,h,.153,0,Math.atan2(-dz,dx));
      if(wet)k.box('darkWood',x,-.24,z,span+.02,.39,.193,0,Math.atan2(-dz,dx));
    }
    const outer=guide.filter(g=>Math.abs(g.x)<w*.41&&g.z>.346)
      .sort((a,b)=>sign*(b.x-a.x));
    if(!outer.length)return;
    if(wet){
      if(ferry||/^(cable|nets|hoist|fish|anchor|winch)$/.test(j.job)){
        const pair=[outer[0],outer.at(-1)];
        for(const [i,{x,z}] of pair.entries()){
          k.cylinder('darkWood',x,.25,z,.117,.149,.764,8);
          k.cylinder('iron',x,.528,z,.145,.153,.064,8);
          if(!i)for(let t=0;t<3;t++)k.ring('thatch',x,.119+.086*t,z,.244,.051,Math.PI/2);
        }
        if(Math.abs(pair[0].x-pair[1].x)>1.11&&pair[0].x*pair[1].x>0){
          const middle=[(pair[0].x+pair[1].x)/2,.24,(pair[0].z+pair[1].z)/2];
          for(const {x,z} of pair)k.rod('thatch',[x,.49,z],middle,.046);
        }
      }else{
        const {x,z}=outer[0];
        const amt=Math.min(1,w/4,d/1.62);
        k.withTransform({x:x-sign*.39,z,y:.056,yaw:sign*.174,scale:amt},()=>{
          k.box('darkWood',0,.203,0,1.49,.331,.855);
          for(let m=-1;m<2;m++)k.box('wood',m*.468,.426,0,.427,.089,.849);
          for(const t of both)k.box('iron',t*.5,.257,0,.118,.527,.914);
          consignment(k,j,0,.486,0,.883,2);
          k.rod('bamboo',[-.714,.61,-.32],[.765,.958,.32],.064);
        });
      }
    }else if(!garden){
      const {x,z}=outer[0];
      if(mine){
        k.box('rust',x,.38,z,.78,.453,.607);
        for(const dir of both){
          k.box('iron',x+dir*.28,.391,z,.051,.496,.644);
          k.ball(dir===-1?'basalt':'copper',x+dir*.133,.643,z,.179,.132,.177);
        }
      }else consignment(k,j,x,.259,z,.829,1);
    }
  });
  const pulley=form==='L13'&&j.job==='winch'&&j.shape==='slot';
  const post=guide.filter(t=>Math.abs(local(t.x,t.z).across)>(pulley?2.76:3.6)&&Math.abs(t.x)<w*.415&&t.z>.53)
    .sort((a,b)=>b.z-a.z)[0];
  if(!post||!lod)return;
  const p=local(post.x,post.z);
  bed.piece('fixture','street/workRail/'+j.owner,q=>q.withTransform({x:p.x,y:at.y+.14,z:p.z,yaw},()=>{
    if(form==='L11'&&j.job==='kiln'){
      // 炉下水管转向融雪池，暗色集水口压住亮雪边。
      q.box('granite',0,.219,0,1.349,.606,.735);
      q.box('water',0,.547,0,1.184,.057,.573);
      for(const t of both)q.box('iron',0,.58,t*.343,1.391,.134,.087);
      q.rod('copper',[-.573,.464,0],[-.573,1.286,0],.083);
      q.rod('copper',[-.573,1.284,0],[.039,1.16,0],.082);
      q.rod('daylight',[.056,1.157,0],[.057,.581,.034],.033);
      q.ring('iron',-.558,.923,.211,.246,.043);
    }else if(garden||cold){
      for(const dir of both)q.box('wood',dir*.57,.681,0,.095,1.36,.111);
      for(const h of [.63,1.22])q.box('bamboo',0,h,0,1.31,.094,.117);
      for(let i=-1;i<2;i++)q.ball(cold?'snow':'leaf',i*.365,1.071,0,.207,.17,.21,0xc3d484);
    }else if(mine){
      if(pulley){
        q.box('darkWood',0,.92,.017,.228,2.27,.223);
        q.rod('iron',[0,1.103,.017],[sign*.694,1.921,-.322],.074);
        q.rod('wood',[-sign*.265,1.892,.151],[sign*.864,2.031,-.464],.108);
        q.ring('brass',sign*.79,1.968,-.43,.171,.066);
        for(let n=0;n<9;n++)q.ring('iron',sign*.785,1.722-n*.122,-.436,.078,.028,0,n%2*1.571);
        q.cylinder('rust',sign*.785,.473,-.436,.28,.228,.381,8);
        q.ring('iron',sign*.785,.682,-.436,.286,.052,Math.PI/2);
      }else if(form==='L13'&&['ore','chute'].includes(j.job)){
        for(const t of both)q.rod('wood',[t*.49,-.251,.174],[t*.49,.877,-.32],.093);
        for(let i=0;i<4;i++)q.box('rust',0,.121+i*.161,.122-i*.072,1.277,.151,.112,-.339);
        for(const t of both)q.box('iron',t*.46,.39,.031,.101,.894,.122,.414);
      }else{
        for(const t of both)q.box('iron',.45*t,.475,0,.121,1.247,.104);
        q.box('wood',0,1.086,0,1.26,.143,.211);
        q.add('lantern',{x:.16,y:1.02,z:-.254,scale:.594,lights:false});
      }
    }else if(wet&&j.form==='L12'&&j.job==='oars'){
      for(const t of both){
        q.box('darkWood',t*.584,.354,0,.163,.93,.169);
        q.rod('wood',[t*.581,.092,-.312],[t*.581,1.422,.436],.086);
        q.rod('wood',[t*.577,1.118,.281],[t*.577,.064,.438],.061);
      }
      for(let n=0;n<4;n++)q.box('cedarWood',0,.373+.261*n,-.194+.151*n,1.52,.207,.13,-.485);
      q.rod('bamboo',[-1.017,1.163,.403],[1.043,1.407,.461],.061);
    }else if(wet&&j.form!=='L16'&&j.form!=='L02'){
      q.rod('darkWood',[-.444,.01,0],[.244,1.343,.066],.087);
      q.rod('darkWood',[.444,.01,0],[-.244,1.343,.066],.087);
      for(let i=0;i<3;i++)q.rod('bamboo',[-.876,1.069+i*.082,-.096],[.88,1.24+i*.082,.06],.053);
    }
  }));
}

function workAprons(k,bed,parent) {
  const {layout,form}=bed;
  if(!['L01','L03','L04','L05','L06','L09','L11','L13','L14','L15'].includes(form))return;
  function inside(r,p) {
    let hit=false;
    for(const [i,b] of r.entries()) {
      const a=r.at(i-1);
      if((a.z>p.z)!==(b.z>p.z)&&p.x<a.x+(p.z-a.z)*(b.x-a.x)/(b.z-a.z)) hit=!hit;
    }
    return hit;
  }
  const taken=new Set();
  // 验样案贴无门仓库台脚。只用檐下狭带，入户门、护栏、阶口和转车区留空。
  if(form==='L15')for(const lot of layout.lots){
    if(lot.service||lot.door||lot.facade.edge!==2||lot.footprint.length!==4)continue;
    const [a,b]=lot.footprint.slice(2),yaw=lot.yaw,x=(a.x+b.x)*.5,z=(a.z+b.z)*.5,y=lot.base.y;
    const edge=u=>({x:x+u*Math.cos(yaw)+.34*Math.sin(yaw),z:z-u*Math.sin(yaw)+.34*Math.cos(yaw)});
    const clear=[-.92,0,.92].map(edge);
    if(!layout.surfaces.some(t=>t.elevation.y===y&&t.kind==='street'&&clear.every(p=>
      inside(t.outline,p)&&!layout.framing.some(f=>span(f.at,p)<.96)&&
      !bed.links.some(r=>span(p,r.a)<r.r+.37||span(p,r.b)<r.r+.37))))continue;
    k.withTransform({x,y,z,yaw},()=>{
      for(const d of both){
        k.box('darkWood',d*.83,.37,.26,.19,.73,.61);
        k.box('iron',0,.83,.25+d*.31,2.29,.21,.083);
      }
      k.box('wood',0,.74,.28,2.33,.12,.74);
      for(let j=-2;j<=2;j++){
        k.box('wood',j*.423,.87,.26,.063,.17,.58);
        k.ball(j%2?'strataRock':'basalt',j*.425-.2,.91,.29,.146,.15+.072*Math.sin(j*2),.23,0xb08764);
      }
      k.cylinder('brass',.86,.98,.22,.12,.181,.36,8);
      k.box('brass',.86,1.21,.22,.115,.14,.114);
    });
  }
  // 鱼行对面的无门仓檐挂网，沿柱脚收绳。只取木坪边缘，避开阶口与已有摊件。
  if(form==='L03') for(const lot of layout.lots) {
    if(lot.door||lot.service||lot.facade.edge!==2||lot.footprint.length!==4)continue;
    const [a,b]=lot.footprint.slice(2),width=span(a,b);
    if(width<3.45)continue;
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=lot.base.y,yaw=lot.yaw,c=Math.cos(yaw),s=Math.sin(yaw);
    const edge=u=>({x:x+u*c+.62*s,z:z-u*s+.62*c});
    const clear=[-1.45,0,1.45].map(edge);
    const pad=layout.surfaces.find(t=>t.kind==='plaza'&&t.elevation.y===y&&
      clear.every(p=>inside(t.outline,p)&&!layout.framing.some(f=>span(p,f.at)<1.15)&&
        !bed.links.some(r=>span(p,r.a)<r.r+.87||span(p,r.b)<r.r+.87)));
    if(!pad)continue;
    const repair=width>5;
    // 修船木马随仓房让视，沿仓前木坪独立收一排湿鱼篓和缆绳。
    if(repair)k.withTransform({x,y,z,yaw},()=>{
      for(const t of both){
        const u=t*1.94,p=edge(u);
        if(!inside(pad.outline,p)||layout.framing.some(f=>span(f.at,p)<1.11)||
          bed.links.some(r=>span(p,r.a)<r.r+.8||span(p,r.b)<r.r+.8))continue;
        kitBasket(u,.64,t);
      }
      function kitBasket(u,v,t){
        if(t===1&&stableCode([lot.owner,'coir'])%2){
          // 解开的浮子索顺着肋板摊晾。
          for(let i=-1;i<=1;i++)k.box('wood',u,.17,v+i*.21,1.18,.27,.18,0,.14);
          for(let i=0;i<6;i++)k.ring('thatch',u,.35+.077*i,v,.36-.013*i,.051,Math.PI/2,0,0,0xce9845);
          for(let i=0;i<5;i++)k.ball('wood',u-.47+i*.21,.41,v+.26,.084,.114,.087,0xe27647);
          return;
        }
        const count=t===1?1:2;
        for(let i=0;i<count;i++){
          const x=u+i*t*.59,z=v-i*.18;
          k.cylinder('thatch',x,.36,z,.409,.29,.72,10,0xc28b56);
          for(const h of [.15,.54,.71])k.ring('darkWood',x,h,z,.298+h*.157,.032,Math.PI/2);
          for(let j=-1;j<=1;j++){
            k.ball(j?'slate':'iron',x+j*.16,.73,z,.086,.113,.34,0xb2d0cd);
            k.box('slate',x+j*.16,.78,z+.29,.123,.083,.15,.43);
          }
        }
        if(t===1){
          for(let i=0;i<5;i++)k.ring('thatch',u,.083+i*.092,v+.64,.36-.022*i,.062,Math.PI/2,0,0,0xc28a4c);
        }else{
          for(let i=-1;i<=1;i++)k.box('wood',u-.23,.082,v+.59+i*.16,1.72,.126,.136,0,.06*i);
        }
      }
    });
    bed.piece('lot',(repair?'repair-bench/':'net-loft/')+lot.owner,kit=>kit.withTransform({x,y,z,yaw},()=>{
      if(repair) {
        // 宽仓前两副木马托着待换的船舷板，刨花和补缝绳搁在板头。
        for(const t of both){
          for(const d of both)kit.box('darkWood',t*.94,.37,.42+d*.2,.14,.78,.14,-d*.29);
          kit.box('wood',t*.94,.73,.42,.21,.13,.83);
        }
        for(const d of both) {
          kit.box('wood',0,.83,.42+d*.17,1.61,.102,.31,0,0,0,0xd99059);
          for(const t of both)kit.box('wood',t*1.21,.91,.42+d*.17,.86,.102,.31,0,0,t*.19,0xd99059);
        }
        for(let i=0;i<3;i++)kit.ring('thatch',-.61,.93+i*.081,.42,.25-.025*i,.048,Math.PI/2);
        kit.box('iron',.49,.98,.41,.4,.18,.21,0,.2);
        kit.rod('wood',[.37,1.01,.46],[.61,1.22,.46],.057);
        for(let n=0;n<7;n++)kit.ring('thatch',.29-.089*n,.924,.46+.16*Math.cos(n),.054,.019,0,.63*n);
        return;
      }
      for(const t of both){
        kit.box('darkWood',t*1.48,1.22,.49,.14,2.44,.14);
        kit.box('iron',t*1.48,.17,.49,.21,.34,.21);
        kit.rod('darkWood',[t*1.49,1.76,.49],[t*.89,2.34,.49],.06);
      }
      kit.box('wood',0,2.3,.49,3.3,.14,.17);
      // 菱形网眼下缘按挂点垂落，软木浮子穿在上索。
      const knot=(i,j)=>[i*.146,2.21-.142*j-.25*Math.cos(i*.16),.59+.065*Math.sin(i*.69+j*.31)];
      for(let i=-9;i<=9;i++){
        if(i%3===0)kit.ball('thatch',...knot(i,0),.091,.132,.09,0xd68640);
        if(i<9)kit.rod('darkWood',knot(i,0),knot(i+1,0),.034);
        for(let j=0;j<10;j++)if((i+j)%2===0)for(const t of both)
          if(Math.abs(i+t)<=9)kit.rod('wood',knot(i,j),knot(i+t,j+1),.018,0xa9bb9b);
      }
      for(let i=0;i<3;i++){
        kit.ring('thatch',-.91,.06+i*.087,.55,.32-i*.036,.051,Math.PI/2,0,0,0xc49663);
        kit.box('wood',.73,.101+i*.161,.49,1.08,.148,.63,0,.07*i);
      }
      for(const t of both)kit.box('iron',.73+t*.37,.26,.49,.081,.51,.71);
    }));
  }
  for(const lot of layout.lots) {
    if(!isWorkCourt(lot))continue;
    const [a,b]=lot.footprint.slice(lot.facade.edge);
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=lot.base.y,yaw=lot.yaw;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const point=(u,v)=>({x:x+u*c+v*s,z:z-u*s+v*c});
    const surface=layout.surfaces.find(t=>t.elevation.kind==='flat'&&Math.abs(t.elevation.y-y)<.002&&
      !taken.has(t)&&inside(t.outline,point(0,1.86)));
    if(!surface)continue;
    taken.add(surface);
    const deck=parent.children.find(o=>o.name==='bridge/'+surface.id);
    const kit=deck?bed.kit():k;
    function limits(v0,v1,max) {
      return both.map(sign=>{
        let length=0;
        for(let n=1;n<=4*max;n++) {
          const u=sign*n*.25;
          if(![v0,(v0+v1)/2,v1].every(v=>inside(surface.outline,point(u,v))))break;
          length=n*.25;
        }
        return length;
      });
    }
    kit.withTransform({x,y,z,yaw},()=>{
      const strip=(m,x,v,w,d,h,tint)=>kit.box(m,x,h-.035,v,w,.07,d,0,0,0,tint);
      if(form==='L05'||form==='L13') {
        // 矿车从吊臂下的收料口沿窄轨推到另一头。枕木端头与铺面齐平。
        const v=form==='L05'?2.83:2.1;
        const [left,right]=limits(v-1.02,v+1.02,10);
        const length=left+right,x=(right-left)*.5;
        if(Math.min(left,right)<1||length<5)return;
        const n=Math.floor(length/.84),step=length/n;
        for(let i=0;i<n;i++){
          const u=step*(i+.5)-left;
          strip(i%3?'darkWood':'wood',u,v,.23,1.82,.013,0xb2a594);
          if(i%3===0)for(const dir of both)strip('iron',u,v+dir*.76,.106,.126,.025);
        }
        for(const dir of both) {
          strip('soot',x,v+dir*.58,length,.19,.019);
          strip('iron',x,v+dir*.58,length,.098,.034,0xffe6c3);
          // 轨端埋入铸铁回车盘，轨顶留一道平槽。短端也不在出口立挡车柱。
          const u=x+dir*(length*.5-.28);
          strip('iron',u,v,.55,1.96,.029);
          for(const side of both) {
            strip('soot',u,v+side*.48,.53,.054,.036);
            for(const a of both)strip('brass',u+a*.18,v+side*.83,.074,.084,.037);
          }
        }
        return;
      }
      if(form==='L04') {
        // 灯市的铺席以过阶水沟收边。红编带压住竹篾，席中保留平整通道。
        const [left,right]=limits(.85,4.12,4.89);
        const len=left+right;
        if(len<3.25)return;
        if(lot.facade.bays[0].includes('lanternRack')) {
          // 扎灯架前接两道长席晾纸，横向竹压条对齐两侧石沟。
          const x=(right-left)*.5;
          strip('darkWood',x,2.48,len,3.19,.012);
          for(const t of both) {
            strip('bamboo',x,2.48+t*.71,len-.17,1.31,.021,0xeac797);
            strip('slate',x,2.48+t*1.51,len-.03,.16,.022);
          }
          const n=Math.ceil(len/1.35);
          for(let j=0;j<=n;j++)strip('wood',.13-left+(len-.26)*j/n,2.48,.075,2.91,.029);
          return;
        }
        const n=Math.max(2,Math.floor(len/1.62)),w=len/n;
        for(let i=0;i<n;i++) {
          const u=(i+.5)*w-left;
          strip('darkWood',u,2.48,w-.013,3.19,.012);
          strip('velvet',u,2.48,w-.074,3.01,.019,0xa83525);
          for(let j=-5;j<=5;j++) strip('thatch',u,2.48+j*.242,w-.29,.231,.026,i%2?0xd89854:0xeab470);
          for(const t of both)strip('brass',u+t*(w*.5-.11),2.48,.027,2.92,.028);
        }
        return;
      }
      if(form==='L11') {
        // 地暖管向两个街角分流。入口留出连续的融雪面，两侧开检修口。
        const [left,right]=limits(1.22,3.55,8);
        const len=left+right,x=(right-left)*.5;
        if(len<3)return;
        const n=Math.ceil(len/1.52),w=len/n;
        strip('slate',x,2.39,len,2.3,.012);
        for(let i=0;i<n;i++) {
          const u=(i+.5)*w-left;
          strip('granite',u,2.39,w-.034,1.42,.023,i%3?0xc3bba9:0xada797);
          for(const d of both) {
            const v=2.39+d*.92;
            strip('iron',u,v,w-.023,.41,.02);
            strip('copper',u,v,w-.08,.09,.025);
            for(let j=-3;j<=3;j++)strip('iron',u+w*j/7,v,.087,.36,.036);
          }
        }
        return;
      }
      if(form==='L06') {
        // 印场外沿做一段承接送纸车的换板栈，石槽带走岩壁渗水。
        const [left,right]=limits(.92,4.12,5.45);
        const len=left+right,x=(right-left)*.5;
        if(len<3.25)return;
        strip('slate',x,2.52,len,3.18,.013);
        const n=Math.floor(len/1.52),w=len/n;
        for(let i=0;i<n;i++) {
          const u=(i+.5)*w-left;
          for(let j=0;j<6;j++)
            strip('darkWood',u+(j-2.5)*w/6,2.36,w/6-.021,2.67,.023,j%3?0xc0ac98:0x927863);
          for(let j=-2;j<=2;j++)strip('iron',u+w*j/5,3.92,.17,.32,.031);
          for(const v of [1.27,3.48])strip('iron',u,v,w-.04,.097,.031);
        }
        return;
      }
      if(form==='L14') {
        // 秤前编草晒席，缝入细竹骨。碎谷留在席角，保持过路面平整。
        const [left,right]=limits(1.09,4.47,6.9);
        const len=left+right;
        if(len<3)return;
        const n=Math.max(1,Math.floor(len/2.24)),w=len/n;
        for(let i=0;i<n;i++) {
          const u=(i+.5)*w-left;
          strip('darkWood',u,2.78,w-.11,3.3,.011);
          strip('thatch',u,2.78,w-.28,3.11,.019,i%2?0xc3a269:0xe9c17c);
          for(let j=-4;j<=4;j++)strip('wood',u,2.78+j*.347,w-.18,.034,.026);
          for(const dir of both)strip('darkWood',u+dir*(w*.5-.23),2.78,.053,3.19,.031);
        }
        return;
      }
      if(form==='L15') {
        // 货栈前的验货坪从石基向外接出，铸板压在承重条石上。
        const [left,right]=limits(1.19,4.94,4.91);
        const len=left+right,x=(right-left)*.5;
        if(len<3.5)return;
        // 过磅车靠着挑棚一侧停放，前面留出穿街的带状通路。
        const berth=[2.84,1.96,3.58].flatMap(v=>[-1.67,1.47,-.79,.36].map(u=>({u,v})))
          .find(({u,v})=>left+u>1.27&&right-u>1.27&&[-1,0,1].every(t=>{
            const p=point(u+t,v);
            return !layout.framing.some(f=>span(f.at,p)<1.04)&&!bed.links.some(r=>span(p,r.a)<r.r+.75||span(p,r.b)<r.r+.75)
              &&layout.views.every(view=>span(p,view.at)>1.63);
          }));
        if(berth){
          const {u,v}=berth;
          for(const t of both){
            for(const d of both){
              kit.ring('iron',u+.78*t,.34,v+d*.54,.26,.066);
              kit.box('brass',u+.78*t,.34,v+d*.54,.087,.54,.093);
            }
            kit.box('wood',u,1.04,v+t*.56,2.19,.82,.13);
            kit.box('darkWood',u+1.06*t,1.04,v,.13,.83,1.17);
            for(const d of both)kit.box('iron',u+t*.79,1.06,v+d*.637,.136,.91,.084);
          }
          kit.box('iron',u,.61,v,2.33,.18,1.36);
          for(let j=-3;j<=3;j++)kit.ball(j%3?'basalt':'ochreCliff',u+j*.251,1.41+.19*Math.cos(j),v+.22*Math.sin(j),.27,.26,.32);
          kit.rod('iron',[u+1,.69,v],[u+1.42,1.31,v],.061);
        }
        strip('iron',x,3.07,len,3.72,.013);
        const n=Math.floor(len/1.62),w=len/n;
        for(let i=0;i<n;i++) {
          const u=(i+.5)*w-left;
          for(const d of both) {
            strip('rivetSteel',u,3.07+d*.868,w-.047,1.68,.023,0xdcba98);
            strip('brass',u,3.07+d*1.63,w-.16,.06,.032);
            for(let j=-1;j<=1;j++)strip('iron',u+j*.23,3.07+d*1.39,.09,.23,.031);
          }
        }
        return;
      }
      if(form==='L01') {
        const [left,right]=limits(1,4.64,3.25);
        const len=left+right,u=(right-left)*.5;
        if(len<3.25)return;
        const n=Math.ceil(len/.36);
        strip('iron',u,2.82,len,3.62,.011);
        for(let i=0;i<n;i++)
          strip('boardwalk',(i+.5)*len/n-left,2.82,len/n-.023,3.3,.019,i%3?0xcfc2aa:0x9d8360);
        for(const dir of both) {
          strip('iron',u,2.82+dir*1.19,len,.113,.031);
          for(let j=0;j<4;j++)strip('iron',u+dir*(len*.5-.48),1.47+.9*j,.84,.089,.029);
        }
        return;
      }
      // 鱼行的过滤槽与草药圃的透水步道。按进深决定能留几格。
      const fish=form==='L03',v=fish?2.18:2.34,d=fish?.72:1.07;
      const [left,right]=limits(v-d,v+d,fish?6:8.75);
      const len=left+right,x=(right-left)*.5;
      if(len<3)return;
      strip(fish?'iron':'rootBark',x,v,len,2*d,.013);
      const n=Math.ceil(len/(fish?.32:.66)),step=len/n;
      for(let j=0;j<n;j++){
        const u=(j+.5)*step-left;
        if(fish)strip('darkWood',u,v,step*.74,1.32,.026);
        else {
          const diff=.22*Math.sin(j*2.3);
          for(const side of both)strip('weatheredStone',u,v+diff*.5+side*.51,step-.046,
            .97-side*diff,.022,j%2?0xadbb8c:0xc8c5a5);
        }
      }
      if(fish)for(const dir of both)strip('iron',x,v+.46*dir,len,.062,.035);
    });
    if(deck) {
      const piece=kit.finish();
      piece.traverse(o=>{o.userData.noPick=true;});
      deck.add(piece);
    }
  }
}

// 非入户院落沿用地块承台与整组让视。横向、进深跟实测屋基走，竖向固定米制。
// 在后墙或侧墙安排生产设备，正面留下门洞，作业台靠外才能从街上看到。
function workCourt(k,ctx,frame,plan) {
  const {lot,lod}=ctx,{w,d}=frame;
  const junction=ctx.districtLayout.terrain.junction;
  if(junction?.owner===lot.owner)return streetWorkshop(k,ctx,frame,plan,junction);
  const form=ctx.districtLayout.terrain.form,goods=lot.facade.bays[0];
  const {seed,trim,foot,roof}=plan;
  const rich=lod===2,side=seed%2?1:-1;
  const unit=(id,x,z,options={})=>k.addModel(id,{x,z,lights:false,...options});
  const box=(mat,x,y,z,w,h,d,tint)=>k.box(mat,x,y,z,w,h,d,0,0,0,tint);
  const beam=(a,b,r=.075,m=trim)=>k.rod(m,a,b,r);
  function lean(x,z,w,d,h,material=roof) {
    const back=z-d,high=h+.16*d;
    box(trim,x,h,z,w,.22,.22);
    for(const dir of both) {
      const u=x+dir*(w*.5-.22);
      box(trim,u,h/2,z,.19,h,.19);
      box(foot,u,.18,z,.34,.36,.34);
      beam([u,h-.82,z],[u-dir*.78,h,z]);
      beam([u,h-.64,z],[u,h+.16,z-1.1]);
      beam([u,h,z],[u,high,back],.105);
    }
    k.box(material,x,(h+high)*.5+.12,z-d/2,w+.23,.19,d+.48,.159);
    if(rich) for(let j=0,n=Math.ceil(w/.72);j<=n;j++) {
      const u=x+(j/n-.5)*w;
      beam([u,h+.2,z+.23],[u,high+.28,back-.2],.042,trim);
    }
  }
  function wall(mat,h) {
    box(mat,0,h*.5,-4.76,5.96,h,.32);
    for(let j=-1;j<=1;j++) box(trim,j*2.84,h*.5,-4.51,.19,h,.2);
    box(trim,0,h-.11,-4.52,6,.21,.22);
  }
  function hoist(x,z,h,reach,stone) {
    box(trim,x,h*.5,z,.29,h,.32);
    box(trim,x,h-.33,z+reach*.41,.23,.24,reach*1.28);
    beam([x,h*.49,z],[x,h-.35,z+reach*.71],.113);
    for(const a of both) {
      beam([x,h*.54,z],[x+a*.55,.2,z+.38],.087);
      box('iron',x,h*.52+a*.37*h,z,.35,.17,.38);
    }
    k.ring('iron',x,h-.42,z+reach,.22,.044,0,Math.PI/2);
    beam([x,h-.24,z+reach],[x,2.04,z+reach],.034,'iron');
    for(const dir of both) beam([x,2.04,z+reach],[x+dir*.52,1.21,z+reach],.032,'iron');
    box(stone?'granite':'wood',x,1.45,z+reach,1.31,.56,.78,0xe8d0b4);
    for(const t of both) box('iron',x+t*.48,1.45,z+reach,.07,.61,.81);
  }
  function hearth(x,z,r,h) {
    k.cylinder('brick',x,h*.45,z,r*.84,r,h*.9,10);
    k.cylinder('brick',x,h*.99,z,r*.48,r*.84,h*.22,10);
    for(const t of [.14,.84,1.12]) k.cylinder('iron',x,h*t,z,r*(t>1?.58:1.02),r*(t>1?.58:1.02),.132,10);
    box('iron',x,.76,z+r*.92,1.04,1.16,.21);
    box('light',x,.69,z+r*1.04,.8,.55,.07,0xff7e32);
    for(const q of both) box('iron',x+q*.21,.69,z+r*1.1,.054,.65,.072);
    box('granite',x,.15,z+r*1.19,1.51,.3,.83);
  }
  k.withTransform({scale:[w/6,1,d/5]},()=>{
    box(foot,0,.008,-2.5,6,.081,5);
    box(trim,0,.08,-.16,5.9,.11,.23);
    const a=side,variant=seed%3;
    const place=(x,z,options)=>unit(goods,x,z,{y:.05,...options});
    function shelves(x,z,width,n,herbs=false) {
      for(const dir of both)box(trim,x+dir*width*.5,1.31,z,.12,2.62,.64);
      for(let i=0;i<n;i++) {
        const y=.32+i*.63;
        box(trim,x,y,z,width,.095,.64);
        for(let j=0;j<5;j++) {
          const color=[0xa44b32,0xe7b66d,0x516775,0x866d41,0x979152][(j*3+i+variant)%5];
          const u=x+(j-2)*width*.18;
          if(herbs) {
            k.cylinder('brick',u,y+.21,z,.174,.122,.34,6);
            k.ball('leaf',u,y+.43,z,.214,.18,.21,color|0x508020);
          } else box('paper',u,y+.25,z,width*.16,.29+((j+i)%3)*.112,.41,color);
        }
      }
    }
    function rack(x,z,w,h,dyed) {
      for(const dir of both)box(trim,x+dir*w*.47,h/2,z,.119,h,.121);
      box(trim,x,h,z,w,.11,.124);
      const n=dyed?6:10;
      for(let j=0;j<n;j++){
        const u=x+w*((j+.5)/n-.5),drop=.77+.19*((j+variant)%3);
        if(dyed)box('velvet',u,h-drop*.5,z+.06,w/n-.052,drop,.065,
          [0x99432d,0xe7c277,0x4e8292][(j+variant)%3]);
        else {
          beam([u,h,z],[u,h-.42,z],.016);
          k.ball('slate',u,h-.49,z,.092,drop*.32,.089,j%2?0xffd3ab:0xc4e5ef);
        }
      }
    }
    function loft(h,mat) {
      wall(mat,h);
      box(trim,0,2.68,-3.58,5.88,.27,2.61);
      box(mat,0,(h+2.76)/2,-3.58,5.73,h-2.76,2.32);
      for(let j=-2;j<=2;j++) {
        box(trim,j*1.07,3.64,-2.36,.91,1.34,.12);
        box(j===variant-1?'light':'slate',j*1.07,3.64,-2.27,.67,1.06,.095,0xeab568);
        box(trim,j*1.07,3.64,-2.18,.064,1.1,.081);
      }
      k.box(roof,0,h+.11,-3.49,6.11,.23,3.25,.134);
      for(const dir of both)box(trim,dir*2.76,1.34,-2.47,.21,2.76,.21);
    }
    if(form==='L01') {
      if(d>w*1.32) {
        // 深仓把吊臂架在门内，车身纵向驶入。浅棚仍在街侧横向接车。
        wall('boardwalk',4.37);
        hoist(-a*1.55,-3.78,4.5,2.74,false);
        lean(a*1.31,-.47,3.03,4.2,3.31,'snowRoof');
        unit('street.coveredWagon',a*1.34,-2.41,{w:4.35,d:1.94,yaw:a*1.57,y:.05});
        unit('street.tradeSet.unloading',-a*1.37,-3.15,{w:2.3,d:1.79,y:.04});
        return;
      }
      wall('boardwalk',3.93);
      lean(0,-1.75,5.7,3,3.52);
      for(const t of both) box(trim,t*2.76,.44,-3.16,.23,.88,2.66);
      if(goods==='street.coveredWagon'){
        unit(goods,-.54,-1.27,{w:4.38,d:1.92,y:.05,yaw:.04});
        unit('street.tradeSet.unloading',-.75,-3.57,{y:.04});
        box('boardwalk',2.19,.38,-2.04,1.14,.72,3.14);
        unit('street.crates.t2',2.25,-1.71,{scale:.68,y:.75,yaw:1.57});
        unit('street.barrelStack.t2',1.83,-3.79,{y:.05});
      } else {
        unit(goods,side*1.14,-3.4,{y:.04});
        unit('street.cart',-side*1.42,-2.09,{y:.04,yaw:1.56,scale:.93});
        unit('street.rope',side*.45,-.87,{y:.06});
        if(rich) unit('street.crates.t2',side*1.89,-1.08,{y:.06,scale:.81});
      }
      for(let i=-2;i<=2;i++) box(i%2?'paper':plan.accent,i*.69,3.17,-1.55,.67,.62,.08,0xe0bb83);
    } else if(form==='L02') {
      // 粮埠的上仓、下秤和斜撑转轮。
      if(d>5.2){
        wall('brick',2.19);
        lean(0,-.34,5.94,2.05,3.02,'thatch');
        for(const t of both) {
          box(trim,t*2.75,1.68,-2.39,.19,3.37,.21);
          k.cylinder('thatch',t*1.26,1.91,-3.76,1.07,1.08,3.73,10);
          k.cylinder('tile',t*1.26,4.45,-3.76,.081,1.33,1.37,10);
          for(const y of [1.26,2.76])k.cylinder('darkWood',t*1.26,y,-3.76,1.13,1.13,.14,10);
        }
      } else loft(4.85,'plasterLime');
      place(-a*.9,-1.43,{w:2.94,d:1.82});
      box(trim,a*1.83,1.25,-2.1,.37,2.5,.42);
      k.ring('wood',a*1.83,1.19,-1.77,1.03,.123);
      for(let j=0;j<5;j++) {
        const t=Math.PI*j/5,u=Math.cos(t),v=Math.sin(t);
        beam([a*1.83+u,1.19+v,-1.77],[a*1.83-u,1.19-v,-1.77],.057,'wood');
      }
      if(d<=5.2)unit('street.barrelStack.t2',a*1.33,-3.79,{y:.06});
    } else if(form==='L03') {
      // 两扇相向的鱼行，秤台前铺碎冰。
      wall('boardwalk',2.17);
      rack(a*.48,-4.32,4.47,3.54,false);
      unit('street.awningReed',-a*.78,-2.79,{y:.04,w:4.02});
      place(-a*.9,-1.22,{w:3.07,d:1.19});
      box('wood',a*1.75,.57,-1.87,1.66,1.09,2.49);
      box('frost',a*1.75,1.14,-1.87,1.5,.14,2.28);
      for(let j=-2;j<=2;j++) k.ball('slate',a*1.75,1.27,-1.87+j*.4,.59,.094,.156);
    } else if(form==='L04') {
      if(goods.includes('lanternRack')) {
        // 扎灯作坊开向坡道，双坡顶下挂一面试色的纸屏，做好的灯挂在侧架。
        wall(plan.upper,3.12);
        box(trim,0,4.21,-2.65,.22,.22,4.52);
        for(const t of both) {
          k.box(roof,t*1.52,3.71,-2.65,3.33,.19,4.6,0,0,-t*.36);
          box(trim,t*2.68,1.54,-.63,.23,3.08,.24);
          box(trim,t*2.68,3.03,-2.65,.23,.22,4.26);
          box(foot,t*2.68,.19,-.63,.41,.38,.41);
          for(const v of [-.63,-4.48])beam([0,4.17,v],[t*3,3.01,v],.113);
          beam([t*2.68,2.21,-.63],[t*1.79,3,-.63]);
        }
        box(trim,0,3.04,-.63,5.91,.21,.21);
        box(trim,0,3.57,-.63,.15,1.1,.19);
        for(let j=-2;j<=2;j++)box('paper',j*1.02,1.65,-4.37,.94,2.25,.081,
          [0xe8b276,0xa7462c,0xf2c997,0x467886,0xc96342][j+2]);
        place(-a*1.17,-1.22,{w:2.68,d:1.28});
        box('boardwalk',a*1.39,.44,-1.61,1.9,.84,2.3);
        for(let j=-1;j<=1;j++) {
          const x=a*1.39+j*.57;
          k.cylinder('bamboo',x,1.12,-.89,.221,.23,.54,8);
          beam([x,1.31,-.9],[x+j*.16,1.85,-.86],.035,'bamboo');
        }
        unit('street.paperLantern',a*1.74,-.61,{y:2.75,scale:1.06});
        return;
      }
      if(d<4) {
        // 浅铺靠挡墙搭单坡茶棚，竹帘收在一侧，长凳面向梯田。
        wall(plan.upper,3.8);
        lean(0,-.67,5.8,4.05,3.11,'tile');
        place(-a*1.07,-2.15,{w:2.68,d:2.21});
        unit('street.bench',a*1.7,-2.21,{y:.06,yaw:a*1.57});
        unit('street.flowerBox',a*1.39,-.48,{y:.07,w:2.12});
        for(let j=0;j<4;j++)box('velvet',-a*(.16+j*.63),2.72,-.57,.594,.65,.08,
          j%2?0x904635:0xb55834);
        for(const x of [.91,2.05])unit('street.paperLantern',a*x,-.68,{y:2.99,scale:.86});
        return;
      }
      loft(4.71,plan.upper);
      for(let j=-2;j<=2;j++) {
        const x=j*1.07,y=2.66-Math.abs(j)*.142;
        unit('street.paperLantern',x,-1.88,{y,scale:.75,tint:j%2?0xf1613f:0xffd695});
        beam([x,2.82,-2.41],[x,y,-1.88],.044);
      }
      place(-a*1.19,-.94,{w:2.73,d:1.28});
      unit('street.bench',a*1.62,-1.5,{y:.06,yaw:a*1.57});
      unit('street.flowerBox',a*1.45,-.43,{y:.06});
    } else if(form==='L05') {
      if(d<3.74) {
        // 浅窑沿街并列两座炉膛，中间共用一道排烟竖井。
        wall('brick',3.68);
        unit('arch.forgeFlue',0,-3.71,{h:6.43,y:.04});
        hearth(a*1.36,-2.66,1.22,3.28);
        hearth(-a*1.56,-2.18,.96,2.36);
        for(const t of both) {
          beam([0,3.74,-3.64],[t*1.38,3.74,-2.54],.19,'copper');
          beam([t*1.38,3.74,-2.54],[t*1.38,1.91,-2.54],.19,'copper');
          box('iron',t*1.34,.14,-.39,2.22,.24,.64);
        }
        unit('street.lampPost.wall',0,-4.46,{y:2.46,lights:true,drop:2.72});
        return;
      }
      wall('brick',3.48);
      lean(-side*1.38,-.88,2.91,3.85,3.38,'rivetSteel');
      unit('arch.forgeFlue',1.63*side,-3.72,{h:5.43+seed%3,y:.04});
      hearth(1.47*side,-2.02,1.09,2.68);
      unit(goods==='street.boiler.t2'?goods:'street.pipes.t2',-side*1.36,-3.34,{y:.04});
      unit(goods.endsWith('slagPile')?goods:'interior.workCluster.anvilForge',-side*1.33,-1.16,{y:.04,scale:.88});
      beam([side*1.66,3.13,-3.68],[-side*1.32,3.13,-3.68],.14,'copper');
      for(let j=0;j<3;j++) box('iron',side*(.35+j*.28),.13,-.45,.16,.16,.56);
    } else if(form==='L06') {
      // 顶层铅窗，底层印台前可对照样张。
      loft(5.18,'brick');
      // 展样雨檐从阁楼挑出，灯芯随铺面退让，光源归入现有的街灯预算。
      for(const t of both) {
        box(trim,t*2.43,2.93,-1.18,.16,.17,2.67);
        beam([t*2.43,2.34,-2.47],[t*2.43,2.92,-.68]);
      }
      box(trim,0,2.89,.14,5.35,.22,.19);
      k.box('velvet',0,3.23,-1.18,5.52,.108,2.83,.17,0,0,a>0?0x93493d:0x428485);
      for(let i=-3;i<=3;i++) {
        box('velvet',i*.76,2.78,.26,.739,.35,.066,i%2?0x794132:0xdfb979);
        if(i%2===0) box('brass',i*.76,2.81,.307,.16,.15,.027);
      }
      unit('street.lantern.t2',-a*1.71,.16,{y:2.68,lights:true,groupLights:{main:true},drop:2.28});
      box(trim,a*2.6,2.54,-.31,.21,.74,.22);
      unit('street.lampPost.wall',a*2.6,-.21,{y:2.39,lights:true,groupLights:{kind:'door',main:true},drop:2.64});
      // 展柜的透纸灯箱照出字号，压印、摊晾留在灯下。只用室外灯具的普通亮度。
      for(const x of [-.88,0,.88]) {
        box(trim,x,2.72,.34,.86,.421,.095);
        box('light',x,2.72,.404,.765,.334,.052,0xf0ba67);
        for(let j=-1;j<=1;j++) box('darkWood',x+j*.147,2.72,.448,.064,.113+(j+1)*.042,.021);
      }
      shelves(0,-3.86,5.04,4);
      place(a*1.27,-1.25,{w:2.77,d:1.55});
      if(goods.endsWith('paperBench')) {
        // 印台上方晾样张，旁边拧螺旋压版。不要并排再放同一件亮纸桌。
        const x=-a*1.32;
        box('wood',x,.55,-1.32,2.16,1.05,1.16);
        for(const t of both)box(trim,x+t*.94,1.8,-1.36,.17,1.48,.21);
        box('wood',x,2.41,-1.36,2.23,.22,.27);
        box('iron',x,1.31,-1.36,1.48,.17,1.02);
        k.cylinder('iron',x,2.03,-1.36,.094,.094,1.38,8);
        beam([x-.68,2.13,-1.31],[x+.68,2.13,-1.31],.062,'wood');
        for(let i=0;i<3;i++) {
          const u=a*(.44+i*.84);
          box('plasterLime',u,2.13,-2.26,.72,.94,.046,0xf2d89d);
          for(let j=0;j<4;j++)box('slate',u,2.39-j*.12,-2.22,.35+(i+j)%2*.13,.032,.035);
        }
      } else {
        unit('interior.workCluster.paperBench',-a*1.33,-1.83,{w:2.39,y:.04});
        unit('interior.chair.t2',-a*1.41,-.65,{yaw:Math.PI+.37,y:.04});
      }
    } else if(form==='L07') {
      wall('weatheredStone',2.02);
      hoist(-a*1.74,-3.72,5.1,2.81,false);
      lean(a*1.25,-1.86,3.13,2.91,3.45);
      place(a*1.24,-2.92,{w:2.58,d:1.55});
      for(const x of [1.01,1.86]) k.ring('wood',a*x,.53,-.86,.49,.088);
      box('darkWood',a*1.48,1.11,-.86,2.44,.16,.61);
    } else if(form==='L08') {
      if(goods==='street.rowboat') {
        lean(0,-2.07,5.62,2.5,3.05,'thatch');
        for(let j=-1;j<=1;j++) {
          const z=-4.27+j*.16;
          beam([-2.12,1.42+j*.42,z],[2.12,1.42+j*.42,z],.067);
          box('wood',a*1.64,1.42+j*.42,z,.97,.32,.08);
        }
      } else rack(0,-4.53,5.46,3.42,true);
      for(const x of [-1.32,1.32])box(trim,x,.34,-2.61,.23,.64,2.32);
      unit('street.rowboat',0,-2.61,{y:.79,w:4.59,yaw:.062});
      unit('street.rope',-a*1.74,-.72,{y:.06});
      if(goods!=='street.rowboat')place(a*1.16,-.84,{scale:.78});
      else unit('street.quayBitts',a*1.24,-.72,{y:.05});
    } else if(form==='L09') {
      if(goods.endsWith('mortarBench')) {
        // 林窗里露天捣药，枝杈间横牵索晾药束。棚架让给种植铺。
        wall('rootBark',1.17);
        unit('nature.tree.oak',-a*1.78,-3.49,{w:3.58,h:5.37,d:3.19});
        place(a*.99,-1.04,{w:2.48,d:1.32});
        for(const t of both) {
          beam([t*2.39,.02,-2.62],[t*2.6,3.75,-2.62],.104);
          beam([t*2.38,.11,-2.55],[t*2.45,1.24,-1.51],.067);
          beam([t*2.45,1.24,-1.51],[t*2.45,.07,-1.51],.074);
          box('granite',t*2.39,.18,-2.62,.49,.35,.53);
          beam([t*2.56,3.54,-2.62],[0,3.18,-2.62],.043,'bamboo');
        }
        for(let j=-4;j<=4;j++) {
          const x=j*.52,y=3.18+Math.abs(x)*.14;
          beam([x,y,-2.62],[x,y-.79,-2.62],.024,'bamboo');
          for(const t of both)k.ball('leaf',x+t*.087,y-.57,-2.61,.127,.34,.15,
            [0xc7a735,0x869137,0xb95736][(j+4)%3]);
        }
        for(let j=0;j<3;j++)k.cylinder('thatch',-a*(.67+j*.69),.28,-.87,.34,.25,.54,9);
        return;
      }
      wall('rootBark',2.6);
      lean(-a*.72,-1.93,3.98,2.79,2.89,'cedarShingle');
      shelves(-a*.79,-3.96,3.32,3,true);
      place(-a*1.26,-1.31);
      unit('nature.tree.oak',a*1.7,-3.37,{w:3.51,h:5.76,d:3.2});
      for(const z of [-1.87,-.68])unit('street.flowerBox',a*1.59,z,{y:.07,w:2.26});
    } else if(form==='L10') {
      // 网绳在双桅间下垂，浮子错开，留出通向水面的缺口。
      k.withTransform({z:goods.endsWith('.m')?2.94:1.1,scale:[1,goods.endsWith('.m')?1.23:1,1]},()=>{
        for(const t of both){
          k.cylinder('darkWood',t*2.48,1.92,-3.51,.114,.19,3.84,7);
          beam([t*2.48,3.63,-3.51],[t*2.2,3.52,-3.51],.047);
        }
        for(let j=-5;j<=5;j++) {
          const x=j*.44,y=2.92+.024*j*j;
          beam([x,y,-3.51],[x,y-1.95,-3.44],.027,'bamboo');
          k.ball(j%3?'wood':'plasterLime',x,y,-3.51,.114,.162,.13,j%3?0xfac569:0xf38a51);
          if(j===5)continue;
          for(let i=0;i<5;i++)beam([x,y-i*.48,-3.51],[x+.44,y-i*.48+.024*(j*2+1),-3.51],.024,'bamboo');
        }
      });
      const z=goods.endsWith('.m')?-2.17:-1.15;
      place(-a*1.28,z);
      unit('street.mooring.buoy',a*1.69,z+.29,{y:.06});
      unit('street.mooring.ring',a*1.21,z-.47,{y:.06});
    } else if(form==='L11') {
      if(goods.endsWith('pipes.t2')) {
        // 供热楼与歇脚火塘隔街相望。沿立柱落管，再并进街坪下面。
        loft(5.05,'brick');
        place(-a*1.42,-1.44,{w:2.38,d:1.72});
        for(const r of [.62,1.29]) {
          const x=a*r;
          k.cylinder('iron',x,2.77,-1.78,.167,.184,5.44,8);
          for(const h of [.4,1.68,2.68,4.76])k.cylinder('copper',x,h,-1.78,.21,.21,.12,8);
          beam([x,.47,-1.78],[x,.47,-.42],.14,'iron');
          box('iron',x,.23,-.42,.3,.49,.35);
          box('snow',x,5.57,-1.78,.52,.18,.56);
        }
        hearth(a*1.91,-1.48,.72,1.94);
      } else if(goods.endsWith('boiler.t2')) {
        wall('brick',2.48);
        place(a*1.26,-2.92,{w:2.73,d:2.34});
        for(let r=0;r<3;r++)for(let i=0;i<4-r;i++) {
          const x=-a*(.62+i*.53+r*.252),h=.32+r*.45;
          beam([x,h,-3.96],[x,h,-1.41],.255,'wood');
          if(r===2)beam([x,h+.23,-3.87],[x,h+.23,-1.46],.113,'snow');
        }
        unit('street.bench',a*1.3,-.69,{y:.06});
      } else {
        wall('boardwalk',4.36);
        lean(0,-1.25,5.74,3.62,3.49,'snowRoof');
        place(-a*1.33,-3.17,{w:2.18});
        hearth(a*1.39,-2.49,.97,2.34);
        k.cylinder('iron',a*1.39,4.09,-2.49,.29,.36,3.53,8);
        box('snow',a*1.39,5.94,-2.49,.86,.23,.84);
        unit('street.bench',-a*1.22,-.88,{y:.06});
      }
    } else if(form==='L12') {
      box('boardwalk',0,.09,-2.14,5.91,.13,3.81);
      if(w<5.8) {
        // 窄台没有回转吊臂。以双柱龙门吊把货篓送到手摇绞盘旁。
        for(const t of both) {
          box('darkWood',t*2.57,2.36,-2.79,.33,4.62,.38);
          beam([t*2.57,3.36,-2.79],[t*1.51,4.4,-2.79],.14);
          beam([t*2.57,2.72,-2.79],[t*2.57,.16,-.52],.14);
        }
        box('darkWood',0,4.48,-2.79,5.87,.36,.46);
        for(const t of both)beam([a*1.25+t*.57,4.52,-2.79],[a*1.25+t*.57,1.55,-2.79],.057,'iron');
        box('wood',a*1.25,1.04,-2.79,1.53,1.18,1.47);
        place(-a*1.32,-1.32,{w:2.26,y:.18});
        unit('street.mooring.buoy',a*.52,-.69,{y:.18});
        unit('street.rope',a*1.8,-.73,{y:.18});
        return;
      }
      hoist(a*1.71,-3.8,5.53,2.48,false);
      place(-a*1.32,-1.29,{y:.19,w:2.34});
      unit('street.mooredSkiff',-.56,-3.37,{yaw:1.57,y:.17,w:1.76,d:4.32});
      k.cylinder('darkWood',-.65,2.83,-3.4,.074,.144,5.39,8);
      beam([-2.55,4.1,-3.4],[1.29,4.1,-3.4]);
      for(let i=0;i<6;i++)box('velvet',-.58,3.93-i*.31,-3.2+Math.sin(i*.52)*.35,
        3.64-i*.31,.336,.097,i===2?0x355d73:0xe5cda5);
    } else if(form==='L13') {
      wall('granite',3.2);
      lean(-side*1.42,-1.33,2.95,3.43,3.22);
      hoist(side*1.74,-3.39,4.82,2.36,true);
      unit(goods,-side*1.39,-3,{y:.04,w:2.52,d:1.65});
      box('darkWood',-side*.84,.38,-.81,1.92,.75,.91);
      box('granite',-side*.78,.97,-.81,1.84,.47,.87,0xffe5be);
      for(let i=0;i<5;i++) box('iron',-side*(.32+.21*i),1.22,-.77,.045,.18,.16);
      beam([-side*1.27,1.22,-.74],[-side*1.72,1.44,-1.02],.042,'wood');
      box('iron',-side*1.71,1.47,-1.02,.19,.17,.33);
      for(let i=0;i<3;i++) box('weatheredStone',side*.35,.21+i*.38,-3.66,1.3-i*.21,.36,1.31);
    } else if(form==='L14') {
      // 秤棚、楼仓、井台有时跨阶相望，分别用草顶、挑出的仓楼和露天井架。
      if(goods.endsWith('.m')) {
        if(d<3.74){
          wall('boardwalk',3.11);
          for(const t of both) {
            const x=t*2.57;
            box(trim,x,1.76,-2.13,.25,3.54,.24);
            beam([x,2.34,-2.13],[x,3.4,-.49]);
            k.box('velvet',t*1.46,3.83,-2.48,3.21,.121,4.54,0,0,-t*.31,t===a?0xc36845:0xb08e5d);
          }
          unit('street.lantern.t2',-a*2.25,-.86,{y:3.54,lights:true,drop:3.14});
        } else {
          wall('plasterLime',2.54);
          lean(0,-2.17,5.68,2.53,2.97,'thatch');
        }
        place(-a*1.23,-2.14,{w:2.87,d:1.94});
      } else if(goods.endsWith('drawWell')) {
        rack(0,-4.11,5.1,2.6,true);
        place(-a*1.23,-1.91,{w:2.87,d:2.34});
        for(const t of both)box(foot,1.34*a,.36,-3.32+t*.46,2.81,.63,.19);
        box('slate',1.34*a,.46,-3.32,2.68,.19,.88);
      } else {
        loft(4.76,'boardwalk');
        place(-a*1.23,-1.68,{w:2.87,d:1.94});
        for(const dir of both) {
          const x=dir*2.37;
          beam([x,1.93,-2.56],[x,2.7,-.57]);
          box(trim,x,2.73,-1.48,.172,.22,2.24);
          unit('street.signHerb',x,-1.11,{y:1.58,scale:.51});
        }
        k.box(roof,0,2.96,-1.46,5.83,.13,2.14,.119);
      }
      for(let i=0;i<5;i++) {
        const x=a*(1.04+i%2*1.02),z=-.92-Math.floor(i/2)*1.18;
        k.cylinder('thatch',x,.74,z,.51,.29,1.41,7);
        k.cylinder('darkWood',x,.85,z,.441,.434,.081,7);
        if(rich)for(let j=-1;j<=1;j++) k.rod('thatch',[x,.88,z],[x+j*.33,1.63+j*.12,z+.16],.093);
      }
    } else if(form==='L15') {
      if(goods.endsWith('guildBoard')) {
        loft(5.08,'sandstone');
        place(-a*1.51,-1.3,{w:2.16});
        shelves(a*1.18,-1.94,2.19,3);
        box('boardwalk',a*1.06,.46,-.84,2.44,.91,1.08);
        return;
      }
      const deep=d>7;
      if(deep)loft(5.42,'sandstone');
      else wall('sandstone',3.27);
      place(-a*1.33,-3.43,{w:2.34});
      for(const t of both) {
        const x=t*2.59;
        box(trim,x,2,-1.36,.31,3.98,.33);
        box(trim,x,2.35,-4.55,.24,4.68,.24);
        beam([x,4.1,-1.36],[x,4.62,-4.55],.148);
        beam([x,3.2,-1.36],[x-t*.77,4,-1.36],.092);
      }
      if(deep)k.box('rivetSteel',0,4.17,-1.65,5.81,.18,1.54,.17);
      else for(let j=-3;j<=3;j++) k.box('velvet',j*.82,4.39,-2.94,.82,.112,3.71,.16,0,0,j%2?0xa4482c:0xd9b263);
      box('iron',0,3.79,-1.36,.23,.52,.21);
      box(trim,0,4,-1.36,5.94,.31,.41);
      box('brass',0,3.55,-1.36,4.39,.17,.18);
      for(const dir of both) {
        const x=dir*1.74,y=1.19+dir*.24;
        for(const t of both)beam([x,3.55,-1.36],[x+t*.85,y,-1.36],.036,'iron');
        k.cylinder('brass',x,y,-1.36,.83,.56,.22,9);
        unit('street.crates.t2',x,-1.36,{y:y+.12,scale:dir<0?.66:.38});
      }
    } else if(form==='L16') {
      // 谷口帆布帐篷，棚下一侧凭秤交货，另一侧包扎上车。
      if(w<d){
        wall('boardwalk',2.17);
        lean(-a*1.42,-.41,2.94,4.31,3.46,'tile');
        unit('street.coveredWagon',a*1.34,-2.4,{yaw:1.57,w:4.37,d:2.17,y:.04});
        place(-a*1.43,-2.96,{w:2.52,d:1.94});
        unit('street.rope',-a*1.15,-.78,{y:.06});
        return;
      }
      for(const z of [-4.53,-1.86])box(trim,0,1.91,z,.19,3.8,.18);
      for(const t of both) {
        k.box('velvet',t*1.46,3.18,-3.24,3.21,.134,3.36,0,0,-t*.413,t===a?0xb7542f:0xd7b476);
        beam([t*2.86,2.56,-1.6],[t*2.85,.18,-.17],.036);
      }
      place(0,-3.23);
      unit('street.crates.t2',-a*1.5,-1.04,{y:.06});
      unit('street.barrelStack.t2',a*1.54,-.82,{y:.06});
    }
  });
}

// 在坡面等高线中找有连续进深的一段地。场地与通路、邻区、树丛分开，
// 各行顺坡逐层落下；越过折坡时截短，避免把山坳填成方块。
function hillside(k,bed,seed,lod) {
  const {form,layout,at,clearance}=bed;
  const uses={
    L01:['orchard','paddock','oats'],L02:['oats','paddy','reed'],L03:['fish','nets','reed'],
    L04:['orchard','vine','flowers'],L05:['kiln','logs','coal'],L06:['memorial','paper','vine'],
    L07:['logs','cut','paddock'],L08:['paper','fish','orchard'],L09:['herbs','flowers','vine'],
    L10:['nets','reed','paddy'],L11:['pine','logs','snow'],L12:['fish','paper','nets'],
    L13:['stone','cut','stone'],L14:['paddy','oats','herbs'],L15:['memorial','cut','oats'],
    L16:['paddock','oats','logs']
  }[form];
  if(!uses) return;
  const sites=[...bed.sites.values()].flat(),patches=[],occupied=[];
  const pos=(p,a,u,v)=>({x:p.x+u*Math.cos(a)+v*Math.sin(a),z:p.z-u*Math.sin(a)+v*Math.cos(a)});
  const wet=p=>bed.water!==null&&at(p)<bed.waterAt(p)+.24;
  const head=layout.views?.[0]??{at:layout.spawn.at,angle:layout.spawn.facing};
  const range=layout.terrain.boundary;
  const candidates=[];
  for(let i=0;i<range.length;i++) {
    const p=range[i],q=range[(i+1)%range.length],n=Math.ceil(span(p,q)/6.2);
    for(let j=0;j<n;j++) for(const r of [.79,1.06,1.33,1.63]) {
      const f=(j+.45)/n,x=(p.x+(q.x-p.x)*f)*r,z=(p.z+(q.z-p.z)*f)*r;
      const center={x,z};
      if(wet(center)||clearance(center)<2.64||sites.some(b=>span(b.p,center)<b.width*.74+4.2)) continue;
      const salt=stableCode([seed,i,j,r]);
      const dx=x-head.at.x,dz=z-head.at.z;
      const side=dx*Math.cos(head.angle)-dz*Math.sin(head.angle),depth=dx*Math.sin(head.angle)+dz*Math.cos(head.angle);
      const bias=depth< -5&&Math.abs(side)<14?-13:0;
      const angle=Math.atan2(at({x:x-1,z})-at({x:x+1,z}),at({x,z:z-1})-at({x,z:z+1}));
      candidates.push({center,angle,salt,rank:bias+Math.abs(r-1)*12+salt%77*.15});
    }
  }
  const allowed=p=>!sites.some(s=>span(p,s.p)<s.width*.76+1.2||s.track.some(t=>{
    const u=Math.max(0,Math.min(1,((p.x-t.a.x)*t.x+(p.z-t.a.z)*t.z)/t.d));
    return Math.hypot(p.x-t.a.x-u*t.x,p.z-t.a.z-u*t.z)<1.86;
  }))&&!bed.groves.some(t=>span(t.p,p)<1.68)&&clearance(p)>(form==='L13'?2.62:1.2);
  for(const {center,angle,salt} of candidates.sort((a,b)=>a.rank-b.rank)) {
    if(patches.some(p=>span(p,center)<8.5)) continue;
    const use=uses[(salt+seed)%uses.length],rows=[];
    const broad=['vine','oats','paddy','herbs','flowers','orchard'].includes(use);
    const field=broad&&(use==='oats'||['L06','L14','L16'].includes(form));
    const n=field?3+(salt>>>7)%3:broad?4:use==='paper'?2:3;
    // 沿同一等高线校正田中轴。两边田埂一起弯，避免在折坡处各行相互穿插。
    const bends=new Map();
    function bend(u) {
      if(!field)return 0;
      const key=Math.round(u/1.33);
      if(bends.has(key))return bends.get(key);
      const grade=at(pos(center,angle,u,1))-at(pos(center,angle,u,-1));
      const bias=at(center)-at(pos(center,angle,u,0));
      const shift=Math.max(-.87,Math.min(.87,bias*grade/(.18+.5*grade*grade)));
      bends.set(key,shift);
      return shift;
    }
    for(let i=0;i<n;i++) {
      const length=broad?8+((salt>>>(i*4))%4):4+((salt>>>(i*4))%4),row=[];
      for(let j=0;j<length;j++) {
        const u=(j-(length-1)*.5)*1.33+.66*Math.sin(i+seed);
        const offset=(i-(n-1)*.5)*1.68;
        const delta=bend(u+1.33)-bend(u-1.33);
        const turn=field?Math.atan2(-delta,2.66):0;
        const q=pos(center,angle,u,offset+bend(u));
        if(!allowed(q)||wet(q)||occupied.some(o=>span(o,q)<1.93)) {
          if(row.length>=(broad?4:3))break;
          row.length=0;continue;
        }
        const high=at(pos(q,angle,0,-.73)),low=at(pos(q,angle,0,.78));
        const y=at(q);
        if(Math.abs(high-low)>1.78||row.length&&Math.abs(y-row.at(-1).y)>.74){
          if(!broad||row.length>=4)break;
          row.length=0;continue;
        }
        row.push({...q,y,high,low,turn});
      }
      if(row.length>=(broad?4:3))rows.push(row);
    }
    if(rows.length<2) continue;
    occupied.push(...rows.flat());
    const detail=lod===2;
    const yard=['nets','paper','fish','reed'].includes(use);
    const mat=yard?'boardwalk':use==='stone'||use==='cut'||use==='memorial'?'granite':
      ['coal','kiln'].includes(use)?'cinder':form==='L11'?'snow':'mud';
    // 每片田沿等高线找连续平畦。陡坎才分层，同一阶的沟、田埂和作物连起来。
    const crops=broad;
    if(crops) for(const row of rows) {
      let group=[],low=Infinity,high=-Infinity;
      function level(){
        for(const q of group)q.level=high+.13;
        group=[];low=Infinity;high=-Infinity;
      }
      for(const q of row) {
        const h=Math.max(q.y,q.high-.24);
        if(h>low+.53||h<high-.53)level();
        group.push(q);high=Math.max(high,h);low=Math.min(low,h);
      }
      level();
    }
    for(const [i,row] of rows.entries()) for(const [j,q] of row.entries()) {
      const code=stableCode([salt,i,j]),start=j===0,end=j===row.length-1;
      const top=q.level??Math.max(q.y,q.high-.27)+.11;
      const yaw=angle+q.turn;
      const corners=both.flatMap(x=>both.map(z=>at(pos(q,yaw,x*.71,z*.89))));
      const bottom=Math.min(q.y,q.low,q.high,...corners)-.42;
      k.withTransform({x:q.x,y:top,z:q.z,yaw},()=>{
        const width=field?1.39+Math.abs(q.turn)*.61:1.33;
        k.box(mat,0,(bottom-top)*.5,0,width,top-bottom,crops?1.68:1.49,0,0,0,
          field?(code%3?0x755841:0x644e3d):crops?0x9d8366:0xba9d81);
        if(crops&&form!=='L04') {
          const h=top-bottom+.11;
          const drain=field&&j===1+((salt>>>i)%Math.max(2,row.length-2));
          const run=drain?width-.43:width;
          k.box('mud',drain?-.215:0,.11-h*.5,.72,run,h,.24,0,0,0,0x976e4c);
          if(!field||code%4)k.box('moss',drain?-.215:0,.106,.73,run,.089,.225,0,0,0,field?0x625c43:0x948d54);
          if(drain)k.box('slate',width/2-.22,.059,.53,.34,.106,.61);
          if(start||end)k.box('mud',start?-.59:.59,.021,0,.15,.24,1.39);
          if(top-q.low>.46)k.box('weatheredStone',0,-h*.5,.792,1.31,h,.15,0,0,0,0x886855);
        }
        if(form==='L04') {
          // 每畦末端错开收口，坡外沿砌深浅不同的毛石，垂藤越过压顶。
          const drop=top-q.low;
          if(drop>.21) {
            const h=drop+.45;
            k.box('weatheredStone',0,-h/2,.73,1.32,h,.157,0,0,0,code%2?0xc19e83:0xb1987e);
            k.box('sandstone',0,-.02,.754,1.33,.141,.22);
            if(code%3!==1)for(const d of both) {
              const n=(code%4+2);
              for(let r=0;r<n;r++) k.ball('leaf',d*(.19+(r%2)*.083),.085-r*.148,.836,.24-r*.024,.181,.145,0x8fb276);
            }
          }
          if(start||end) k.ball('leaf',start?-.46:.46,.14,.573,.36,.37,.46,0x9cac61);
        }
        if(yard) {
          if(use==='reed'){
            for(let u=-2;u<=2;u++)k.rod('thatch',[u*.22,0,.12],[u*.24+.084,1.2+(code%7)*.13,.05],.065);
            return;
          }
          const h=use==='fish'?2.11:1.74;
          if(start||end||j%2===1)k.cylinder('darkWood',0,h*.47,0,.059,.087,h*1.11,6);
          k.box('darkWood',0,h,0,1.35,.083,.097);
          if(use==='paper'){
            if((i+j+salt)%3===0) {
              k.rod('darkWood',[-.58,0,.31],[.53,h,0],.059);
              k.box('wood',0,.19,0,1.29,.12,.58);
              return;
            }
            // 纸张分幅夹在晾杆上，斜撑接回本层，不再向坡外插一块斜板。
            for(const t of both){
              k.box('darkWood',t*.58,h*.5,0,.085,h,.087);
              k.rod('wood',[t*.58,0,-.414],[t*.58,1.19,0],.052);
              const x=t*.267,drop=.67+((code+t+3)%3)*.124;
              k.box('parchment',x,h-drop*.5,.063,.492,drop,.031,0,0,t*.032,0xe9c691);
              for(const u of both)k.box('wood',x+.154*u,h-.012,.085,.049,.187,.081);
              for(let n=1;n<5;n++)k.box('soot',x,h-.125-n*.083,.089,n===4?.181:.322,.019,.011);
            }
            k.box('wood',0,.29,0,1.29,.097,.533);
            for(let i=-2;i<3;i++)k.rod('parchment',[i*.208,.437,-.199],[i*.208,.437,.199],.093);
          }
          else if(use==='fish') for(let n=-1;n<=1;n++) {
            k.rod('darkWood',[n*.39,h,0],[n*.39,h-.47,0],.023);
            k.ball('slate',n*.39,h-.57,0,.12,.44,.142,0xcdbf9f);
          } else for(let n=-2;n<=2;n++){
            k.rod('darkWood',[n*.26,h,.11],[n*.26-.15,.19,-.11],.022);
            k.box('darkWood',0,.91+n*.27,0,1.34,.033,.049);
          }
          return;
        }
        if(use==='memorial'){
          k.box('weatheredStone',0,.16,0,.93,.33,.71,0,0,0,0x918575);
          const h=.63+.19*(code%4);
          k.box('granite',0,.33+h/2,0,.71,h,.33);
          k.box('weatheredStone',0,h+.34,0,.79,.14,.42,0,0,0,0x918575);
          k.ball('leaf',.29,.38,.41,.35,.25,.26);
          return;
        }
        if(use==='pine'||use==='snow') {
          if(use==='pine'&&j%2===i%2) {
            const size=1+code%5*.13;
            // 保留原三层树冠的高度和占地，霜色随枝片分开，避免背坡出现白锥。
            k.addModel(code%3?'nature.tree.cedar.a':'nature.tree.pine.b',{
              y:-.043,yaw:code%19*.33,w:1.72*size,h:2.093+1.32*size,d:1.72*size,lod:1,
              remap:{leaf:'frost',rootBark:'snowSlush'},lights:false});
          } else {
            k.box('darkWood',0,.61,.47,.14,1.26,.12);
            for(const h of [.51,.94])k.box('darkWood',0,h,.47,1.34,.19,.08);
            k.ball('snow',0,.14,.28,.72,.33,.45);
          }
          return;
        }
        if(use==='stone'||use==='cut') {
          const lifts=1+(code%3),w=.94+(code%9)*.032;
          for(let v=0;v<lifts;v++) k.box('weatheredStone',0,.18+v*.36,.03,w-.08*v,.35,.78+(code%4)*.11,0,(code%11-5)*.021,0,0xc6c0b9);
          if(use==='cut'&&start) {
            for(const s of both)k.rod('darkWood',[s*.44,0,.48],[s*.17,2.63,0],.084);
            k.box('darkWood',0,2.55,0,1.43,.16,.22);
            k.rod('iron',[0,2.55,.14],[0,1.12,.15],.034);
          }
          return;
        }
        if(use==='kiln'||use==='coal'||use==='logs') {
          if(use==='kiln'&&j%3===0) {
            k.cylinder('brick',0,.57,0,.51,.69,1.14,8);
            k.cylinder('brick',0,1.28,0,.29,.54,.29,8);
            const h=.51+(code%5)*.22;
            k.cylinder('soot',0,1.4+h/2,0,.16,.23,h,7);
            k.box('soot',0,.43,.585,.53,.62,.09);
            k.box('light',0,.31,.658,.36,.22,.05,0,0,0,0xf2762a);
          } else if(use==='logs'||end) {
            for(let n=0;n<5;n++) {
              const z=n<3?(n-1)*.39:(n-3.5)*.39,y=n<3?.18:.51;
              k.rod('darkWood',[-.61,y,z],[.61,y,z],.186);
            }
          } else k.ball('soot',0,.09,.01,.69,.41+(code%5)*.09,.63);
          return;
        }
        // 同一块地保留一段采收后的裸土，邻近几垄的苗高有相关性。
        const growth=field?.66+.21*Math.sin(salt*.11+i*.72+j*.97)+.031*(code%7):1;
        const gap=field&&(code%9===1||i===0&&j<2||end&&code%3===1||
          use==='oats'&&Math.sin(i*.66+j*.95+salt*.137)>.64);
        if(use==='paddy') {
          // 狭田背坡蓄水，坝沿随坡脚降低。缺口下泄到下一层。
          k.box('slate',0,.051,0,1.33,.093,1.25,0,0,0,field?0x636d5a:0x7bbeb1);
          for(const dir of both) {
            if(dir===1&&j===1)continue;
            k.box('mud',0,.111,dir*.651,1.34,.232,.191);
          }
          for(const s of both) {
            if(s===-1?start:end)k.box('mud',s*.59,.102,0,.147,.23,1.22);
            for(let n=-1;n<=1;n++) {
              if(gap||field&&(code+n+s)%5===0)continue;
              const u=n*.39,h=(.19+(code%7)*.037)*growth;
              k.rod('leaf',[u,.09,s*.31],[u+s*.1,h+.11,s*.24],.074);
              if(detail)k.rod('leaf',[u,.08,s*.31],[u-s*.08,h+.06,s*.34],.047);
            }
          }
          return;
        }
        if(use==='paddock') {
          const side=start?-1:end?1:0;
          if(side||!i||i===rows.length-1){
            const z=(i===0?-1:1)*.62;
            k.box('darkWood',side*.57,.51,z,.127,1.07,.127);
            for(const h of [.38,.84]) {
              if(side)k.box('wood',side*.57,h,0,.11,.125,1.52);
              if(!i||i===rows.length-1)k.box('wood',0,h,z,1.36,.121,.107);
            }
          }
          if(i===1&&start){
            k.box('darkWood',0,.26,0,.69,.48,1.28);
            k.box('thatch',0,.52,0,.56,.148,1.14);
          } else k.ball('moss',0,.04,0,.53,.12,.51,0xb2b258);
          return;
        }
        if(start||end||i===0) {
          k.box('darkWood',0,.36,-.62,.11,.91,.11);
          if(i===0)for(const y of [.33,.72])k.box('darkWood',0,y,-.62,1.35,.091,.082);
        }
        if(use==='vine') {
          const head=field?1.18+.14*Math.sin(i+salt):1.39;
          if(!field||j%2===0||end)k.box('darkWood',0,head*.52,0,.096,head+.11,.101);
          for(const h of [head*.58,head]){
            k.box('darkWood',0,h,0,width+.02,.071,.079);
            if(gap)continue;
            for(const t of both) {
              if(field&&h===head&&(code+t)%4===0) continue;
              const tint=field?[0x53543e,0x61593f,0x474a3b,0x70674c][(code+t+1)%4]:
                h>1?(code%2?0x94ae58:0xa2b762):0x607736;
              k.ball('leaf',t*.33,h+.09+t*.041,.06,.46*growth,(.34+(code%5)*.035)*growth,.44*growth,tint);
              if(field&&detail&&code%3===1)k.ball('velvet',t*.34,h-.14,.23,.074,.118,.074,0x654458);
            }
          }
        } else if(use==='orchard'&&j%2===i%2) {
          const h=1.14+(code%7)*.13;
          k.cylinder('darkWood',0,h/2,0,.081,.16,h,6);
          // 树冠由错落的小枝团叠成，雪天只积在各团顶上，不会连成一颗白球。
          for(let n=0;n<6;n++) {
            const a=n*2.4+code,r=n<4?.34:.12,s=.4+(code+n*5)%4*.055;
            k.ball('leaf',r*Math.cos(a),h+(n<4?.04+n%2*.17:.37+(n-4)*.17),r*Math.sin(a),s,s*.72,s*.92,
              n%3?0x829557:0xb8b883);
          }
          if(detail)for(let u=-1;u<=1;u++)k.ball('thatch',u*.46,h+u*.16,.79,.12,.12,.12,0xff6a25);
        } else for(const z of [-.37,.29]) {
          if(gap) continue;
          const h=(.26+(code%6)*.049)*growth;
          if(use==='flowers'||use==='herbs')for(let u=-1;u<=1;u++) {
            const x=u*.38,v=z+.073*Math.sin(code+u),r=h+u*.049;
            k.ball('leaf',x,r*.27,v,.267,r*.66,.274,field?0x68683e:0xbcbf87);
            k.ball('plasterLime',x+.048,r*.93,v,.123,.095,.127,[0xc54428,0xc17593,0xf7ce61][(code+u+1)%3]);
          } else {
            const oats=use==='oats';
            for(const t of both) {
              const sway=oats?.093*Math.cos(j*1.47+i+z*4+t):0;
              k.ball(oats?'thatch':'leaf',t*.33+sway,h*.39,z+sway,oats?.32+sway:.48,h*.76,.317,
                field?(oats?[0x987442,0x897143,0x767343,0xb29966][(code+t+1)%4]:0x666a48):0x899f56);
            }
            if(detail&&oats)for(let u=-2;u<=2;u++)k.rod('thatch',[u*.24,.04,z],[u*.24+.095,h+.21,z+.09],.045,0xd9a557);
          }
        }
      });
    }
    patches.push(center);
    if(patches.length>=(form==='L10'?7:11))break;
  }
}

// 先给当街的工位配一条浅吃水驳船。岸线切过凹口后可用的直边往往很短，
// 逐段找缆桩，再沿岸转动船身试泊。岸外两侧的桥脚、鱼棚和地床都须避开。
function workPunt(k,bed,used){
  const {layout,at,clearance,waterAt}=bed,j=layout.terrain.junction,v=layout.views?.[0];
  if(!v||!j||!['L02','L03','L08','L10','L12','L16'].includes(j.form))return;
  const slab=layout.surfaces.find(s=>s.id===layout.spawn.surface);
  if(!slab||slab.elevation.kind!=='flat'||slab.elevation.y-bed.water>2.45)return;
  const top=slab.elevation.y,c=Math.cos(v.angle),s=Math.sin(v.angle),ring=slab.outline;
  const sign=Math.sign(ring.reduce((v,b,i)=>v+ring.at(i-1).x*b.z-ring.at(i-1).z*b.x,0));
  const wharf=[];
  for(const [i,a] of ring.entries()){
    const b=ring[(i+1)%ring.length],size=span(a,b);
    if(size<1.03)continue;
    const dx=(b.x-a.x)/size,dz=(b.z-a.z)/size;
    const n=Math.ceil(size/1.36);
    for(let u=.5;u<n;u++){
      const x=a.x+u/n*(b.x-a.x),z=a.z+u/n*(b.z-a.z);
      const post={x:x+sign*dz*.42,z:z-sign*dx*.42};
      if(span(post,v.at)>12||clearance(post)<.21)continue;
      for(const d of [1.72,2.32,2.97]){
        const p={x:x+sign*dz*d,z:z-sign*dx*d};
        const y=waterAt(p);
        if(top-y<.32||top-y>2.45||at(p)>y-.29||clearance(p)<.68||
          used.some(t=>span(t,p)<4.81))continue;
        const depth=(p.x-v.at.x)*s+(p.z-v.at.z)*c,up=y-v.at.y-1.87;
        const scale=1-(depth*.94+up*.342)/26.42;
        const across=((p.x-v.at.x)*c-(p.z-v.at.z)*s)/scale,height=(up*.94-depth*.342)/scale;
        if(Math.abs(across)>8.85||Math.abs(across)<2.29||height< -5.11||height>2.72)continue;
        const rank=Math.abs(Math.abs(across)-5.72)+Math.abs(height+3.29)+d*.56+
          (across*j.side>0?1.63:0)+.68*Math.abs(dx*s+dz*c);
        wharf.push({p,y,post,rank,yaw:Math.atan2(-dz,dx)});
      }
    }
  }
  for(const berth of wharf.sort((a,b)=>a.rank-b.rank)){
    const {p,y,post}=berth;
    for(const twist of [0,.36,-.36,.73,-.73,1.48]){
      const yaw=berth.yaw+twist,dx=Math.cos(yaw),dz=-Math.sin(yaw);
      const point=(x,z)=>({x:p.x+dx*x-dz*z,z:p.z+dz*x+dx*z});
      const good=[0,1,-1,2,-2,3,-3,4,-4].every(i=>{
        const o=point(i*.39,0),beam=.67-.023*i*i;
        return clearance(o)>beam&&at(o)<y-.26&&Math.abs(waterAt(o)-y)<.04&&
          both.every(t=>at(point(i*.39,t*(beam-.11)))<y-.17);
      });
      if(!good)continue;
      const winch=['cable','hoist','winch','anchor'].includes(j.job);
      const fish=['nets','fish','salt'].includes(j.job);
      const color=aprons[j.dye];
      k.withTransform({...p,y,yaw},()=>{
        for(let i=-4;i<=4;i++){
          const x=i*.376,w=.562-.0227*i*i,h=.217+i*i*.013;
          k.box('darkWood',x,.034,0,.39,.267,w*1.78);
          for(const dir of both){
            k.box('cedarWood',x,h*.62,dir*w,.405,.424,.102,-dir*.314,i*dir*.119,i*.042);
            k.box('wood',x,h*.62+.218,dir*(w+.066),.422,.083,.104,0,i*dir*.119,i*.042);
          }
        }
        for(const dir of both){
          k.box('wood',dir*1.562,.32,0,.197,.41,.455);
          k.box('darkWood',dir*1.053,.373,0,.19,.093,.808);
        }
        if(winch){
          for(const t of both){
            k.box('darkWood',-.42+t*.361,.498,0,.116,.704,.753);
            k.ring('wood',-.42+t*.358,.839,0,.43,.047,0,Math.PI/2);
          }
          for(let i=-2;i<=2;i++)k.ring('thatch',-.42+i*.128,.832,0,.314,.083,0,Math.PI/2);
          k.rod('iron',[-.94,.84,0],[.112,.84,0],.082);
          consignment(k,j,.575,.174,.036,.776,1);
        }else if(fish){
          for(const t of both){
            k.box('wood',t*.426,.359,0,.772,.356,.761);
            for(let n=-1;n<=1;n++)k.ball('rivetSteel',t*.421,.565,n*.21,.314,.096,.086,0x9bc4cf);
          }
          k.rod('bamboo',[-1.25,.498,-.15],[1.31,1.363,-.111],.05);
        }else{
          for(let n=-1;n<=1;n++)k.rod('bamboo',[-1.343,.502,n*.149],[1.31,.639,n*.149],.068);
          for(const t of both)k.ring('thatch',.671*t,.578,0,.223,.048,0,Math.PI/2);
          k.box('velvet',.05,.662,0,.536,.081,.511,0,0,.061,color);
        }
      });
      const front=(post.x-p.x)*dx+(post.z-p.z)*dz>0?1:-1;
      const line=point(front*1.13,0);
      const foot=Math.min(y-.52,at(post)-.34);
      k.cylinder('darkWood',post.x,(foot+top+.287)*.5,post.z,.115,.148,top+.287-foot,8);
      k.ring('thatch',post.x,top+.098,post.z,.146,.043,Math.PI/2);
      k.rod('thatch',[post.x,top+.099,post.z],[line.x,y+.436,line.z],.027);
      used.push(p);
      return;
    }
  }
}

// 岸线实测五个船体截面，逐一验水深、净空、锚地和邻船。渡船按码头优先级靠岸。
function mooredFleet(k,bed,seed) {
  const {layout,waterAt,at,clearance,form}=bed;
  const used=(layout.framing??[]).filter(f=>/rowboat|fishingBoat/.test(f.asset)).map(f=>f.at);
  workPunt(k,bed,used);
  const spots=[],view=layout.views?.[0]??layout.spawn;
  for(const s of layout.surfaces) {
    if(s.elevation.kind!=='flat'||!['quay','boardwalk','plaza'].includes(s.kind))continue;
    const ring=s.outline,top=s.elevation.y;
    const sign=Math.sign(ring.reduce((v,b,i)=>v+ring.at(i-1).x*b.z-ring.at(i-1).z*b.x,0));
    for(const [i,a] of ring.entries()) {
      const b=ring[(i+1)%ring.length],size=span(a,b);
      if(size<2.73)continue;
      const dx=(b.x-a.x)/size,dz=(b.z-a.z)/size;
      const p=(u,v)=>({x:a.x+dx*u+sign*dz*v,z:a.z+dz*u-sign*dx*v});
      for(const d of [1.64,2.55]) {
        const q=p(size/2,d),y=waterAt(q),salt=stableCode([s.id,i,seed]);
        if(top-y>2.71||top-y<.29)continue;
        const sail=(form==='L03'||form==='L12')&&salt%3!==0;
        const length=sail?6.18:3.84;
        const samples=[-2,-1,0,1,2].map(u=>p(size/2+u*length*.25,d));
        if(samples.some(t=>clearance(t)<(sail?1.36:.91)||at(t)>y-.32||Math.abs(waterAt(t)-y)>.04))continue;
        spots.push({q,y,salt,sail,length,p,size,d,yaw:Math.atan2(-dz,dx),rank:span(q,view.at)+salt%139*.06});
      }
    }
  }
  let n=0;
  for(const {q,y,salt,sail,length,p,size,d,yaw} of spots.sort((a,b)=>a.rank-b.rank)) {
    if(used.some(t=>span(q,t)<length/2+3.62))continue;
    used.push(q);
    k.addModel(sail?'street.fishingBoat':'street.rowboat',{...q,y,yaw:yaw+(salt%2?Math.PI:0),w:length,
      d:sail?2.28:1.32,h:sail?3.76:.85,lights:false});
    for(const dir of both) {
      const a=p(size/2+dir*length*.34,d-.49),b=p(size/2+dir*Math.min(1.72,size*.29),.42);
      if(clearance(b)<.3) continue;
      const bottom=at(b)-.42;
      if(y+.87<=bottom)continue;
      k.cylinder('darkWood',b.x,(bottom+y+.87)/2,b.z,.082,.134,y+.87-bottom,7);
      k.rod('darkWood',[a.x,y+.34,a.z],[b.x,y+.65,b.z],.027);
    }
    if(++n>=(form==='L10'?2:3))break;
  }
}
