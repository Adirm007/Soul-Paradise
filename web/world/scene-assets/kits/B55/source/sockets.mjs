// 手工装配点均在原造型坐标内给出，完工时按包围盒底心换算成成品局部坐标。
// 座标 XYZ，1 格为 1。面朝 +Z。peg/eye 的法向描述挂入路径的横向轴。
import * as T from '/three.module.js';
const UP=[0,1,0], DOWN=[0,-1,0], X=[1,0,0], Z=[0,0,1], ORIGIN=[0,0,0];
const pt=(x,y,z,n=UP,frame)=>({at:[x,y,z],n,...frame?{frame}:{}});
const grip=(x,y,z,n=X)=>pt(x,y,z,n);
const fixed=(fit,points)=>({kind:'fixture',fit,points});
const hand=(fit,points)=>({kind:'tool',fit,points});
const stock=(fit,points)=>({kind:'stock',fit,points});
export const specs={
  OBJ_03_1:stock('圈足承重，槽名 bowl。已有桌面挂点 (0.14,0.82,0.144)，按台上实尺导出，不再乘 1.14。内底 0.047，最高沿约 0.186。',{inside:pt(0,.047,0),rim:pt(0,.184,0)}),
  KIL_07_1:fixed('露胎圈足承重。后搁板承刷，浸入区半径 0.45。与横梁按 pit 同心套放，先取下搁板再落大件。bath 与 rest 可各自隐藏。',{
    brush:pt(0,.884,-.285),bath:pt(0,.686,0),lip:pt(0,.82,.535),pit:pt(0,0,0)
  }),
  KIL_07_2:fixed('四脚支承。格床顶 0.848，横跨至少两根格条，背侧留出挂销。底部接浆盘不承操作件。',{
    tiles:pt(-.385,.8484,-.174),pliers:pt(-.373,.8484,.273),saucer:pt(.393,.8484,-.17),scrap:pt(.391,.8764,.278),
    jug:pt(.359,.8484,.119),sieve:pt(-.373,.8484,.054),peg:pt(0,1.316,-.139,Z)
  }),
  KIL_07_3:fixed('横枕支承，左侧跨板承袋底，三道槽的液面 well1–3 分开。前方两个放浆嘴占用至原坐标 z 0.589。',{
    powder:pt(-.596,.807,0),fine:pt(.59,.585,0),tap:pt(0,.427,.557,DOWN)
  }),
  KIL_07_4:fixed('双橇脚支承，跨池安装。操作区在正面和右侧摇柄。dip 升程 0.48，钩头轴线在池心前 0.101。横梁下方仅供工件，不能作通路。',{
    pit:pt(0,0,0),axle:pt(1.182,1.838,0,X),hook:pt(0,-.22,0,Z,'lift')
  }),
  KIL_08_1:hand('刷箍和柄支承，刷头向 +X，后搁板或格床平放。',{grip:grip(-.176,.043,0),tip:pt(.354,.04,0,X)}),
  KIL_08_2:hand('平放在格床，握柄朝 −X。双臂在销轴上下错层，先提起再开口。',{grip:grip(-.302,.047,0),pivot:pt(.026,.047,0),jaw:pt(.356,.047,0,X)}),
  KIL_08_3:hand('平底木盘跨格条，六块带试痕的釉片朝上，抓两短边。',{grip:grip(.351,.061,0),sample:pt(0,.082,.1)}),
  KIL_08_4:hand('下箍平放，双耳提取。网为实丝，两向可透视。',{grip:grip(.37,.097,0,Z),net:pt(0,.021,0)}),
  KIL_09_1:stock('备料。收口袋以平底放在沉淀槽跨板，袋腹允许外悬，留出袋口取粉。',{mouth:pt(0,.342,0)}),
  KIL_09_2:stock('在制。壶底露胎，手柄朝 +X，壶嘴向 −X，置格床前半侧避开挂销。',{grip:grip(.282,.38,0,UP),mouth:pt(0,.535,0)}),
  KIL_09_3:stock('试烧。圈足支承，置格床后排，亮面朝上。',{sample:pt(0,.034,0),rim:pt(.247,.105,0)}),
  KIL_09_4:stock('回收。碎片成一组，放整板或样盘，不跨漏空格。',{pinch:pt(.024,.025,.065)}),

  KIL_22_1:fixed('四腿支承。侧板承工具，中间透光芯、铅条和压圈可分离。roundel 孔口不承重，操作时从框上取件。',{
    cutter:pt(-.743,.891,0),stick:pt(.75,.891,0),roundel:pt(0,.853,0),edge:pt(0,.881,.48)
  }),
  KIL_22_2:fixed('双橇脚承重。前后槽分别插尖券拼片和磨砂坯，顶面沿 +Y 提出。玻片不承重，取放前需有上方空间。',{
    face:pt(0,.343,.141),blank:pt(0,.343,-.145),rail:pt(0,.495,.24)
  }),
  KIL_22_3:fixed('四斜腿支承。台面 0.705，直料沿 X 进入成型销。两侧铜边为量距基准，弧槽不作平放平台。',{
    feed:pt(.631,.74,.026,X),track:pt(0,.705,0),measure:pt(0,.735,.456)
  }),
  KIL_22_4:fixed('四腿支承，双导轨顶 0.908。固定内面 x −0.245，活动内面 x 0.052 至 0.367，净口 0.297 至 0.612。摇杆在右，空载再调宽。',{
    bed:pt(.014,.908,0),fixed:pt(-.245,1.027,0,X),jaw:pt(-.069,.072,0,[-1,0,0],'jaw'),crank:pt(0,0,0,X,'feed')
  }),
  KIL_23_1:hand('沿拼花案左边板平放，轮轴沿 Z，可独立滚动。',{grip:grip(-.175,.059,0),wheel:pt(.314,.055,0,Z)}),
  KIL_23_2:hand('软垫夹面相对，置板面或料盒旁。离开托板再开合。',{grip:grip(-.236,.037,0),jaw:pt(.183,.037,0,X)}),
  KIL_23_3:hand('宽 0.518 的木脚座可夹在接合台导轨。摇柄朝 +Z，砂轮经过冷却液。',{seat:pt(-.027,0,0,DOWN),axle:pt(-.027,.341,0,Z),grip:pt(.142,0,.324,Z,'grinder')}),
  KIL_23_4:hand('右侧板平放，骨质宽头向 +X；反向小圆头压窄角。',{grip:grip(-.046,.047,0),shoe:pt(.33,.042,0,X)}),
  KIL_24_1:stock('备料。六格平托，彩色裁片可按格显隐，朝上取出。',{cuts:pt(0,.132,0),grip:grip(.384,.085,0,Z)}),
  KIL_24_2:stock('备料。两道扎带托住槽卷，外尾留空，在定形板附近平放。',{roll:pt(0,.042,0),feed:pt(.279,.042,-.239,[0,0,-1])}),
  KIL_24_3:stock('小号成品。铅框和黄铜外圈支承，配套大案同构，尺寸不同，不能直接代换大孔芯。',{core:pt(0,0,0),bezel:pt(0,.02,.331)}),
  KIL_24_4:stock('备料。三片分层叠放，最上片先取，沿边留手指空隙。',{top:pt(0,.136,0),edge:pt(.211,.114,0,X)}),

  FOD_07_1:fixed('石基落地。炉杆沿 X。装配次序为吊钩、立起提梁的锅、可选盖珠，装锅时不折提梁。无火、光源及库存。',{
    bar:pt(0,1.76,.151,X),grate:pt(0,.3415,.114),rest:pt(.788,1.59,.312)
  }),
  FOD_07_2:fixed('四脚支承。桌面 0.810，织带面 0.820。碗置织带，碟架与杯分放两侧。两个抽屉沿正面独立拉出。',{
    bowl:{...pt(.14,.82,.144),rootLocal:true},rack:pt(-.562,.81,-.104),cup:pt(.674,.81,-.153),left:pt(-.389,.631,.447,Z),right:pt(.389,.631,.447,Z)
  }),
  FOD_07_3:fixed('四脚支承。砧板高 0.913，可取下。台面 0.835，食材和器具独立装卸，前侧让开布巾。',{
    cut:pt(-.273,.9133,.024),flat:pt(.543,.835,0),block:pt(-.273,.835,.024),shelf:pt(0,.309,0)
  }),
  FOD_07_4:fixed('四脚承石槽，右侧沥水条顶 0.8845，泵杆在后左。不含水流逻辑，water 层可隐藏。',{
    pump:pt(-.596,1.262,-.419,Z),rest:pt(.574,.8845,0),spout:pt(-.596,1.033,-.114,DOWN)
  }),
  FOD_08_1:hand('吊挂使用，钩面在 YZ，开口绕炉杆。以下弧的梁心定位深锅，切勿平放后仍悬锅。',{
    eye:pt(0,.518,0,X),load:pt(0,.058,0,X),grip:grip(0,.302,0,UP)
  }),
  FOD_08_2:hand('柄向 −X，嘴向 +Z。铜勺下底与柄平放，使用时从灶前提取。',{grip:grip(-.392,.033,0),lip:pt(.265,.16,.239,Z)}),
  FOD_08_3:hand('凹网和长柄下缘支承，木柄向 −X。置平板或水槽旁，使用时以柄为准。',{grip:grip(-.431,.034,0),net:pt(.161,.004,0)}),
  FOD_08_4:hand('四角落桌，抓两侧黄铜耳。分槽给薄碟，不强插整只白陶碗。',{grip:grip(.414,.227,0,Z),slot:pt(0,.085,0)}),
  FOD_09_1:stock('炖煮。锅底平放或以立起的提梁吊装，折梁必须先卸钩。broth 独立控制，盖座 0.477。',{
    eye:pt(0,.432,0,X,'bail'),pivot:pt(.405,.433,0,X),rim:pt(0,.477,0),fill:pt(0,.397,0)
  }),
  FOD_09_2:stock('成品。调用 OBJ-03 v1 的碗体剖面和压纹，缩径加深，双耳朝 ±X。汤面独立调节。',{grip:grip(.254,.155,0,UP),fill:pt(0,.17,0)}),
  FOD_09_3:stock('备料。切块与叶梗成组独立拿取，装在可拆砧板或整板。',{pinch:pt(0,.072,0)}),
  FOD_09_4:stock('盖珠带可拆铜盖。lid、bead、dew 分层，底边与深锅 rim 接合，平放和提起均不改变汤量。',{rim:pt(0,0,0,DOWN),grip:pt(0,.238,0)}),

  FOD_10_1:fixed('四脚支承。锅圈顶 0.903，放壶点向前偏 0.084 让开烟管，炉门左铰链向前开。无常亮面。',{
    heat:pt(0,.903,.084),hinge:pt(-.178,.509,.43),handle:pt(.301,0,.119,Z,'door')
  }),
  FOD_10_2:fixed('双橇脚承重，排水条顶 0.8765。后排叉枝留空，前排可倒扣或正放杯罐。',{
    sugar:pt(-.314,.8765,.12),cup:pt(.262,.8765,.126),post:pt(0,1.329,-.241)
  }),
  FOD_10_3:fixed('四脚承重。操作面 0.813，第一层搁板 1.240，五只带塞空罐按 jar1–5 独立装卸。下门沿 Y 外开。',{
    strainer:pt(0,.813,.16),shelf:pt(0,1.24,-.058),doorL:pt(-.766,.478,.426),doorR:pt(.766,.478,.426)
  }),
  FOD_10_4:fixed('石座支承。枢轴在立柱本体，吊点随臂旋出。只挂已合盖、提梁竖起的壶。摆动前检查前方。',{
    post:pt(-.432,0,0),hook:pt(.894,1.3972,0,Z,'swing')
  }),
  FOD_11_1:hand('平底置炉圈或用提梁顶端挂入吊架。提梁和盖独立，取盖前先收梁，吊装时禁止折梁。',{
    foot:pt(0,0,0,DOWN),eye:pt(0,.365,0,Z,'bow'),spout:pt(-.572,.453,0,[-.849,.528,0]),cap:pt(0,.484,0)
  }),
  FOD_11_2:hand('银网与柄尾支承，柄向 −X，放在罐柜操作面。',{grip:grip(-.269,.025,0),net:pt(.16,.003,0)}),
  FOD_11_3:hand('双耳朝 ±X，底足置沥杯架前排。盖沿 Y 取起，糖层 sugar 单独撤去。',{grip:grip(.312,.249,0,UP),cap:pt(0,.459,0)}),
  FOD_11_4:hand('露胎圈足支承，杯耳朝 +X。内壁、底与口沿连成有厚度的杯身。',{grip:grip(.261,.194,0,UP),inside:pt(0,.041,0),rim:pt(0,.296,0)})
};

export function anchors(id,offset) {
  const points={root:{at:ORIGIN,n:DOWN},base:{at:[offset[0],0,offset[2]],n:DOWN}};
  for(const [label,p] of Object.entries(specs[id].points)){
    points[label]={...p,at:p.frame||p.rootLocal?p.at:p.at.map((v,i)=>v+offset[i])};
  }
  return points;
}
export function socket(root,label){
  const p=root.userData.anchors[label];
  if(!p)throw Error(root.name+' 没有挂点 '+label);
  const frame=p.frame?root.getObjectByName(p.frame):root;
  if(!frame)throw Error(root.name+' 未找到轴系 '+p.frame);
  return {frame,at:new T.Vector3(...p.at),normal:new T.Vector3(...p.n)};
}
// 一律保持物件 Y 向上，yaw 使用 Three.js 的弧度值。父挂点所在轴系自动随动。
export function attach(parent,key,child,mate='root',yaw=0) {
  const target=socket(parent,key), source=socket(child,mate);
  child.rotation.set(0,0,0);child.position.set(0,0,0);child.updateMatrixWorld(true);
  const local=child.worldToLocal(source.frame.localToWorld(source.at));
  child.rotation.y=yaw;
  child.position.copy(target.at).sub(local.applyQuaternion(child.quaternion));
  target.frame.add(child);
  parent.updateWorldMatrix(true,true);
  return child;
}
