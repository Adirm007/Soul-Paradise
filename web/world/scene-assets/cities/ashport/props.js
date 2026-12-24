import {MeshBasicMaterial} from '../../../three.module.js'
import {studio,sides,tau} from './materials.js'
const {sin,cos,PI}=Math
const flat=PI/2

// 陈设按底面中心锚定，可摆在柜台、楼板、街边或壁龛上。
export function prop(k,ctx,name,x=0,y=0,z=0,scale=1,yaw=0) {
  const p=studio(k,ctx)
  const draw=()=>p.at(x,y,z,()=>props[name](p),yaw,scale)
  const model={anchor:'street.anchor',coil:'street.rope',bollard:'street.mooringPost'}[name]
  if(model)p.model(model,{x,y,z,yaw,scale},draw)
  else draw()
}

// 短边夹在摊床与灯柱之间，朝外露出一整排碎冰和木盘沿。
function iceTray({b,lod}) {
  b('deck',0,.04,0,1.22,.08,.62)
  b('reef',0,.104,0,1.16,.048,.57)
  for(const u of sides) {
    b('pitch',u*.42,-.03,.105,.078,.06,.37)
    b('deck',u*.59,.105,0,.04,.075,.62)
    b('deck',0,.094,u*.29,1.14,.04,.04)
    if(lod)for(let j=-2;j<=2;j++)
      b(j%2?'cod':'sail',j*.22,.13,u*.244,.116,.058,.076,0,j*.46)
  }
}

export const props={
  silverCatch(p) {
    iceTray(p)
    const {b,s,at}=p
    for(const u of sides)at(u*.025,.128,u*.138,()=>{
      // 银腹、青背和叉尾。两条鱼头尾相错，眼点在朝上一侧。
      s('cod',.104,.094,0,.371,.105,.123)
      s('jade',.071,.12,-.062,.328,.086,.072)
      s('sail',.132,.132,.066,.295,.065,.061)
      for(const v of sides)b('shingle',-.344,.092,v*.046,.31,.085,.083,0,v*.48)
      s('indigo',.368,.166,.022,.038)
      b('coral',.266,.19,.023,.029,.018,.096,0,.24)
    },u<0?PI:0)
  },
  rockCrab(p) {
    iceTray(p)
    const {s,r}=p
    s('signal',0,.266,-.035,.302,.144,.205)
    s('coral',0,.345,-.055,.239,.073,.155)
    for(const u of sides) {
      for(let i=-1;i<=1;i++) {
        const joint=[u*(.386-.04*i*i),.238,i*.135-.06]
        r('signal',[u*.21,.25,i*.082-.05],joint,.042)
        r('coral',joint,[u*(.52-.049*i*i),.145,i*.177-.06],.028)
      }
      s('indigo',u*.126,.346,.111,.037)
      r('signal',[u*.22,.25,.063],[u*.388,.323,.181],.059)
      s('signal',u*.391,.335,.173,.122,.104,.096)
      for(const v of sides)r('coral',[u*.39,.38,.173],[u*(.39+v*.105),.493,.227],.039)
    }
  },
  counterweight({r,c}) {
    c('jade',0,.21,0,.17,.46,.42);
    r('brasswork',[0,.21,0],[0,1.44,0],.049);
    for(const u of sides){r('brasswork',[0,1.4,0],[u*.67,1.4,0],.048);for(const v of sides)r('hemp',[u*.67,1.4,0],[u*.67+v*.32,.67,0],.018);c('jade',u*.67,.57,0,.39,.135,.21)}
  },
  hammock({b,r,c}) {
    for(const u of sides){c('pitch',u*1.09,.86,0,.071,.103,1.72);for(const v of sides)r('hemp',[u*1.09,1.47,0],[u*.7,.67,v*.46],.034)};
    for(let j=-3;j<=3;j++)b(j%2?'sail':'indigo',j*.219,.51+.026*j*j,0,.257,.092,.92,0,0,.219*j)
  },
  loupes({b,o,r,s,c}) {
    c('tar',0,.093,0,.46,.54,.186);
    r('brasswork',[0,.19,0],[.37,1.22,0],.072);
    o('brasswork',.12,1.16,0,.52,.08);
    s('pane',.12,1.16,0,.48,.48,.119);
    b('sail',.29,1.38,.121,.19,.041,.043,0,0,-.43)
  },
  keys({b,o}) {
    b('deck',0,.79,0,1.96,1.58,.17);
    for(let j=-2;j<=2;j++){o('brasswork',j*.36,1.23,.13,.116,.037);b('brasswork',j*.36,.837,.13,.078,.59,.079);b('brasswork',j*.36+.08,.59,.14,.18,.078,.074);b('sail',j*.36,.25,.114,.23,.14,.071)}
  },
  bunk({b,s}) {
    b('deck',0,.36,0,2.22,.27,.95);
    b('sail',0,.62,0,2.14,.29,.92);
    for(const u of sides)b('pitch',u*.98,.32,0,.14,.64,.83);
    b('indigo',-.36,.79,0,1.26,.11,.94);
    s('sail',.72,.84,0,.262,.124,.39)
  },
  tarPane({b,s}) {
    b('pitch',0,1.06,0,1.89,2.14,.19);
    b('tar',0,1.12,.108,1.62,1.84,.13);
    for(let j=-3;j<=3;j++){b('tar',j*.22,.41,.211,.127,.56+.31*sin(j),.09);s('tar',j*.22,.18+.17*cos(j),.214,.067,.127,.056)};
    b('rivet',0,1.33,.23,1.88,.11,.079,0,0,.27)
  },
  anchor({b,o,r,c}) {
    r('rivet',[0,.24,0],[0,2.22,0],.118);
    o('rusted',0,2.41,0,.24,.086);
    b('deck',0,1.77,0,1.48,.21,.19);
    for(const u of sides){r('rivet',[0,.24,0],[.82*u,.79,0],.13);c('rivet',.82*u,.9,0,.048,.264,.42,4)}
  },
  chain({o}) {
    for(let i=0;i<7;i++)o(i%3?'rivet':'rusted',0,.21+i*.31,0,.226,.058,0,i%2*flat)
  },
  bollard({o,c}) {
    c('tar',0,.49,0,.23,.38,.98);
    c('rivet',0,1,0,.39,.37,.18);
    for(let i=0;i<3;i++)o('hemp',0,.33+i*.122,0,.38-i*.025,.055,flat)
  },
  net({b,r,s}) {
    for(let i=-4;i<=4;i++)for(const u of sides)r('hemp',[i*.21,.08,0],[i*.21+.52*u,1.71,0],.019);
    b('hemp',0,1.72,0,2.89,.074,.079);
    for(let i=-2;i<=2;i++)s(i%2?'sail':'signal',i*.48,1.74,0,.123)
  },
  buoy({o,s,c}) {
    s('signal',0,.73,0,.56,.67,.56);
    c('sail',0,.72,0,.58,.58,.32);
    o('rivet',0,1.49,0,.189,.061);
    c('tar',0,.1,0,.34,.38,.2)
  },
  coil({o,r}) {
    for(let i=0;i<5;i++)o('hemp',0,.08+i*.132,0,.57+.036*sin(i),.083,flat);
    r('hemp',[.6,.64,0],[1,.08,.39],.067)
  },
  flag({b,c}) {
    c('pitch',0,1.43,0,.056,.088,2.86);
    for(let i=0;i<4;i++)b(i===2?'sail':'signal',.21+i*.39,2.31-.071*i,.09*sin(i),.41,.94,.071,0,-.18*cos(i),-.17)
  },
  deadKnot({o,r}) {
    for(const u of sides){o('hemp',u*.29,.64,0,.43,.12,0,u*.53);r('hemp',[.26*u,.96,0],[-.56*u,.079,.18],.106)};
    o('tar',0,.61,0,.35,.096,flat)
  },
  bell({o,s,c}) {
    c('brasswork',0,.75,0,.21,.5,.87);
    c('brasswork',0,.31,0,.48,.61,.19);
    s('rivet',0,.16,0,.133);
    o('rivet',0,1.28,0,.156,.054)
  },
  lamp({b,o,c}) {
    c('jade',0,.11,0,.28,.32,.22);
    c('amber',0,.54,0,.27,.24,.66,8);
    c('jade',0,.96,0,.13,.36,.23);
    o('brasswork',0,1.15,0,.18,.051);
    for(const u of sides)b('tar',u*.18,.57,.19,.054,.74,.066)
  },
  lens({o,s,c}) {
    c('brasswork',0,.33,0,.135,.44,.66);
    for(let j=1;j<=5;j++)o('pane',0,1.51,.26-j*.056,j*.16,.094);
    o('brasswork',0,1.51,0,.91,.077);
    s('cod',0,1.51,.16,.17)
  },
  oiler({b,o,r,c}) {
    c('rusted',0,.53,0,.43,.47,1.06);
    c('rivet',0,1.21,0,.19,.42,.31);
    o('brasswork',-.46,.74,0,.31,.066);
    r('rivet',[.38,.9,0],[.9,1.46,0],.076);
    b('signal',0,.51,.46,.38,.41,.04,0,0,.76)
  },
  valve({b,o,s,c}) {
    c('rivet',0,.63,0,.21,.24,1.26);
    o('signal',0,1.39,.19,.62,.088);
    for(let i=0;i<4;i++)b('rusted',0,1.39,.19,1.24,.064,.075,0,0,i*PI/4);
    s('brasswork',0,1.39,.22,.16)
  },
  gauge({b,o,r,s}) {
    b('rivet',0,.39,0,1.43,.76,.9);
    s('sail',0,1,.19,.67,.67,.18);
    o('rusted',0,1,.26,.69,.099);
    r('signal',[0,1,.39],[.33,1.43,.39],.034);
    for(let i=-4;i<=4;i++)b('tar',sin(i*.47)*.54,1+cos(i*.47)*.54,.32,.041,.09,.036,0,0,-i*.47)
  },
  furnace({o,r,c}) {
    c('rivet',0,.4,0,.92,1.1,.8,12);
    c('beacon',0,1.5,0,.74,.85,1.4);
    c('jade',0,2.45,0,.54,.93,.55);
    for(let i=0;i<10;i++)r('tar',[.86*cos(i*tau/10),.65,.86*sin(i*tau/10)],[.76*cos(i*tau/10),2.26,.76*sin(i*tau/10)],.078);
    o('brasswork',0,1.48,0,.86,.079,flat)
  },
  kettle({o,r,s,c}) {
    s('rivet',0,.51,0,.61,.55,.61);
    o('pitch',0,.94,0,.45,.064);
    c('jade',0,.94,0,.24,.42,.15);
    r('rivet',[.47,.65,0],[.93,1,0],.091)
  },
  chowder({s,c}) {
    for(const u of sides){c('reef',.48*u,.18,0,.42,.23,.36);c('hemp',.48*u,.37,0,.37,.37,.026);for(let i=0;i<3;i++)s('coral',.48*u+.16*sin(i*2),.41,.2*cos(i*2),.089,.053,.068)}
  },
  quilt({b}) {
    b('deck',0,1.48,0,2.38,.11,.13);
    for(const u of sides)b('pitch',u*1.1,.76,0,.092,1.52,.14);
    for(let j=0;j<7;j++)b(j%3?'sail':'indigo',-.81+.27*j,.96,.053*sin(j),.29,1.24,.18)
  },
  fish({b,s}) {
    b('pitch',0,.12,0,1.86,.24,1.33)
    for(const u of sides){
      b('deck',u*.91,.22,0,.09,.33,1.36)
      b('deck',0,.22,u*.66,1.87,.31,.079)
      b('rivet',u*.68,.22,.71,.11,.32,.034)
    }
    for(let i=0;i<9;i++)b('salt',-.77+i*.19,.26,.56*cos(i*3),.17,.07,.14,0,i*.31)
    for(let j=-1;j<=1;j++){s(j?'cod':'coral',0,.36,j*.43,.59,.17,.19);for(const u of sides)b('shingle',-.66,.39,j*.43+u*.081,.36,.13,.14,0,u*.57);s('tar',.41,.49,j*.43,.066)}
  },
  crab({r,s}) {
    s('signal',0,.29,0,.49,.25,.39);
    for(const u of sides){for(let i=-1;i<2;i++)r('coral',[.29*u,.28,i*.13],[.81*u,.06,i*.24],.066);s('coral',.6*u,.39,.43,.24,.18,.21);s('tar',.19*u,.46,.26,.055)}
  },
  salt({o,c}) {
    c('deck',0,.31,0,.73,.63,.62);
    for(const y of [.16,.5])o('rivet',0,y,0,.702,.062,flat);
    c('reef',0,.82,0,.08,.67,.51,9)
  },
  ledger({b}) {
    b('indigo',0,.16,0,1.71,.32,1.11);
    b('sail',0,.32,0,1.58,.073,1.036);
    for(let i=-2;i<=2;i++)b('pitch',0,.37,i*.17,1.32,.019,.035);
    b('signal',.27,.38,.21,.11,.033,1.06)
  },
  customsPress({b,c}) {
    b('jade',0,.12,0,1.58,.24,.96);
    for(const u of sides)b('rivet',u*.64,.76,0,.116,1.46,.13);
    b('rivet',0,1.34,0,1.63,.18,.24);
    c('brasswork',0,1.02,0,.116,.13,1.35);
    b('brasswork',0,.43,0,1,.18,.73);
    b('deck',0,1.66,0,1.38,.11,.16,0,.55)
  },
  scale({b,c}) {
    b('rivet',0,.15,0,1.67,.31,.91);
    c('brasswork',0,.42,0,.74,.21,.28);
    for(let i=0;i<3;i++)c('tar',-.37+i*.35,.72,0,.12,.15,.32+i*.06)
  },
  chart({b,s}) {
    b('parchment',0,.068,0,2,.135,1.31);
    for(let i=-2;i<=2;i++)b('indigo',i*.33,.14,0,.02,.019,1.23);
    for(let j=0;j<5;j++){s('jade',j*.28-.64,.146,.28*sin(j*2),.12,.022,.17);b('signal',j*.28-.64,.18,.28*cos(j),.2,.021,.04,0,.34)}
  },
  tubes({o,c}) {
    for(let i=-2;i<=2;i++){c(i%2?'parchment':'hemp',i*.29,.62+i*.046,0,.13,.14,1.24+i*.092);o('rusted',i*.29,1+i*.092,0,.144,.033,flat);c('tar',i*.29,1.243+i*.092,0,.068,.068,.02)}
  },
  compass({b,s,c}) {
    c('brasswork',0,.19,0,.76,.72,.38,24);
    c('sail',0,.39,0,.65,.65,.033,24);
    for(let j=0;j<8;j++)b('indigo',0,.423,0,1.26,.023,.032,0,j*PI/8);
    b('signal',0,.46,0,1.13,.04,.13,0,.37);
    s('brasswork',0,.49,0,.106)
  },
  sextant({o,r,s}) {
    o('brasswork',0,.73,0,.68,.098);
    r('rivet',[0,1.52,0],[-.61,.33,0],.081);
    r('rivet',[0,1.52,0],[.61,.33,0],.081);
    r('jade',[-.26,.48,.19],[.12,1.5,.19],.051);
    s('pane',.33,1.06,0,.17)
  },
  scope({r,s}) {
    for(let j=0;j<3;j++)r('pitch',[0,1.38,0],[.64*cos(j*tau/3),0,.61*sin(j*tau/3)],.061);
    r('brasswork',[-.86,1.22,0],[.81,1.74,0],.171);
    r('jade',[.51,1.67,0],[.94,1.81,0],.22);
    s('pane',.96,1.82,0,.092,.21,.21)
  },
  helm({b,o,s,c}) {
    c('pitch',0,.6,0,.14,.36,1.2);
    o('deck',0,1.42,.16,.88,.11);
    for(let j=0;j<5;j++)b('deck',0,1.42,.16,2.46,.086,.096,0,0,j*PI/5);
    s('brasswork',0,1.42,.24,.21)
  },
  modelBoat({b,c}) {
    c('pane',0,.19,0,1,.91,.38,12);
    b('deck',0,.53,0,1.59,.28,.52);
    c('pitch',0,1.13,0,.048,.061,1.33);
    b('sail',.38,1.22,0,.72,.78,.057);
    b('signal',-.18,1.74,0,.51,.28,.065)
  },
  odds({b}) {
    b('pitch',0,1.05,0,2.34,2.1,.13);
    for(let i=0;i<4;i++){b('sail',-.49,.46+i*.42,.077,.86,.041,.04);for(let j=0;j<3;j++)b((i+j)%3?'jade':'signal',.18+j*.31,.46+i*.42,.117,.19,.29,.11,0,0,(i-j)*.21)}
  },
  hourglass({b,c}) {
    for(const u of sides){c('jade',0,.74+u*.68,0,.51,.51,.126);b('brasswork',u*.44,.74,0,.046,1.34,.06);c('pane',0,.74+u*.29,0,.22+u*.16,.22-u*.16,.58)};
    c('hemp',0,.23,0,.05,.34,.24)
  },
  dice({b,s}) {
    for(const u of sides){b(u>0?'sail':'signal',u*.36,.33,0,.64,.65,.64);for(let j=-1;j<=1;j++){s('tar',u*.36+j*.17,.34+j*.17,.33,.05);s('tar',u*.36+j*.17,.66,j*.17,.054)}}
  },
  rum({b,c}) {
    for(const u of sides){c('jade',u*.36,.44,0,.24,.26,.88);c('jade',u*.36,1,0,.11,.23,.24);c('deck',u*.36,1.2,0,.11,.12,.18);b('sail',u*.36,.46,.25,.29,.34,.033)}
  },
  cask({b,o,c}) {
    c('deck',0,.67,0,.49,.51,1.34,10);
    for(const y of [.16,.65,1.19])o('rivet',0,y,0,.52,.052,flat);
    b('signal',0,.78,.52,.31,.39,.07,0,0,.73)
  },
  divingBell({b,o,s,c}) {
    s('brasswork',0,.74,0,.76,.74,.76);
    o('jade',0,.74,.64,.41,.099);
    s('pane',0,.74,.71,.38,.38,.15);
    for(let j=-1;j<=1;j++)b('rivet',j*.17,.74,.86,.041,.73,.05);
    c('rivet',0,.16,0,.67,.89,.31)
  },
  pearl({o,s}) {
    for(const u of sides)s('reef',0,.23,u*.32,.76,.2,.48);
    s('cod',0,.57,0,.37);
    o('jade',0,.19,0,.72,.086,flat)
  },
  relic({o,s,c}) {
    c('tar',0,.17,0,.76,.89,.34,8);
    for(let i=0;i<5;i++)o(i%2?'jade':'brasswork',0,1,0,.59,.052,0,i*.58);
    c('jade',0,1,0,.1,.21,.48,6)
  },
  tarJar({b,r,c}) {
    c('rusted',0,.41,0,.51,.45,.82);
    c('tar',0,.81,0,.48,.48,.11);
    r('deck',[0,.74,0],[.56,1.56,0],.063);
    b('tar',.58,1.61,0,.29,.31,.14,0,0,-.51)
  },
  shrine({b,o,s}) {
    b('tar',0,.24,0,1.78,.49,1);
    for(const u of sides){b('pitch',.69*u,1,0,.11,1.34,.17);b('jade',.38*u,1.87,0,.98,.164,.51,0,0,-u*.59)};
    o('brasswork',0,1.11,0,.39,.08);
    s('pane',0,1.11,0,.24)
  },
  concertina({b,s}) {
    for(let j=-5;j<=5;j++)b(j%2?'indigo':'signal',j*.136,.54,0,.14,j%2?.94:.81,j%2?.84:.73);
    for(const u of sides){b('pitch',.84*u,.54,0,.26,1.08,.89);for(let j=0;j<4;j++)s('sail',.84*u,.22+j*.22,.46,.049)}
  },
  drum({r,c}) {
    c('signal',0,.48,0,.63,.61,.96,14);
    c('sail',0,.99,0,.64,.64,.09);
    for(let i=0;i<12;i++)r('hemp',[.65*cos(i*tau/12),0,.65*sin(i*tau/12)],[.65*cos((i+1)*tau/12),.96,.65*sin((i+1)*tau/12)],.031)
  },
  harpoon({r}) {
    r('pitch',[-.9,0,0],[.69,1.67,0],.088);
    for(const u of sides)r('rivet',[.89,1.88,0],[.56+.27*u,1.54-.27*u,0],.074);
    r('rivet',[.51,1.46,0],[.89,1.88,0],.051)
  },
  capstan({b,o,c}) {
    c('rivet',0,.7,0,.52,.46,1.4);
    for(const y of [.13,1.31])c('rusted',0,y,0,.66,.66,.22);
    for(let i=0;i<4;i++)b('deck',0,1.19,0,2.56,.14,.14,0,i*PI/4);
    for(let i=0;i<4;i++)o('hemp',0,.4+i*.124,0,.52,.065,flat)
  },
  buoyRack({b,r,s}) {
    for(const u of sides)b('deck',u,.92,0,.13,1.84,.26);
    b('hemp',0,1.81,0,2.29,.12,.14);
    for(let j=-2;j<=2;j++){r('hemp',[j*.38,1.82,0],[j*.38,.9+.28*sin(j),0],.035);s(j%2?'sail':'signal',j*.38,.84+.28*sin(j),0,.179,.25,.18)}
  },
  seachest({b,o}) {
    b('pitch',0,.48,0,1.82,.97,1.04);
    for(const u of sides)b('brasswork',.59*u,.5,0,.133,1,1.08);
    b('rusted',0,.63,.55,.36,.42,.074);
    o('brasswork',0,.42,.64,.134,.04)
  },
  // 水位尺的铜钉和白漆以米分节，零刻度落在当地潮面。
  tideGauge({b,r,lod}) {
    b('pitch',0,1.64,0,.31,3.86,.24)
    b('tarpaulin',0,1.52,.13,.23,3.04,.026)
    for(let j=0;j<=30;j++) {
      if(!lod&&j%5)continue
      b(j%10?'indigo':'signal',-.036,j*.1,.16,j%5?.078:.18,.035,.036)
    }
    r('pulley',[-.18,3.24,.03],[.18,3.24,.03],.044)
    b('amber',0,3.73,0,.18,.35,.16)
    b('zinc',0,3.96,0,.42,.12,.42)
  },
  // 外海浮球和收网木叉共一根绳，贴在船帮或挑楼的横梁下。
  floatLine({c,b,r,s,o,lod}) {
    b('caulk',0,1.88,0,3.12,.14,.16)
    for(const side of sides)c('pitch',1.41*side,.98,0,.067,.098,1.96,7)
    for(let i=-4;i<=4;i++) {
      const x=i*.29,y=.42+i*i*.042
      r('line',[x,1.86,0],[x,y,.08],.021)
      s(i%3?'signal':'sail',x,y,.08,.123,.165,.126)
      if(lod)o('brasswork',x,1.84,0,.108,.022,0,flat)
      if(i<4)r('line',[x,y,.08],[x+.29,.42+(i+1)**2*.042,.08],.02)
    }
  },
  tideClock({b,c,o,r,lod}) {
    o('brasswork',0,0,0,.98,.124)
    b('indigo',0,0,-.13,1.97,1.97,.21)
    for(let j=0;j<12;j++) {
      const t=j*PI/6,x=cos(t),y=sin(t)
      b('sail',x*.77,y*.77,.04,j%3?.1:.24,.073,.07,0,0,t)
      if(lod)r('rusted',[x*1.12,y*1.12,-.13],[x*1.3,y*1.3,-.13],.057)
    }
    for(const [x,y] of [[.43,.24],[-.3,.57]])r('brasswork',[0,0,.09],[x,y,.09],.056)
    c('brasswork',0,0,.13,.097,.097,.16)
  },
  conch({b,s}) {
    for(let j=0;j<11;j++){const t=j*.72,d=.58-j*.044;s(j%3?'coral':'sail',cos(t)*d,.73+sin(t)*d,j*.02,.24-j*.011,.23-j*.012,.32-j*.011)};
    b('jade',0,.06,0,1.31,.12,.76)
  }
}

// 水手帽、皮围裙与水靴的环境剪影。单面像素列只供远看，不注册交谈或战斗目标。
const dockHands={
  sailor:[0x306389,0x77c4d6,0x223153,0xf2eee1],
  porter:[0x915033,0xd78a49,0x553438,0xe0ccac],
  rigger:[0x316963,0x70ada3,0x2c3644,0xe79b39],
  diver:[0xb38742,0xf2c767,0x6e4b36,0x93bfbe],
  pilot:[0x7d3133,0xc45143,0x412639,0xffdc96]
}
const shoreCrew=[
  '       #######',
  '     ##lllllld#',
  '    #llllddddd#',
  '    #CCCCCCCCC#',
  '   #HHHHCCCCDDD#',
  '    #BBsswwwwB#',
  '    #Bs#ssw#sB#',
  '    #Bs#sss#sB#',
  '     #wsssssB#',
  '     #BwwwwB#',
  '    #llBBBDD#',
  '   #llClldCdC#',
  '  #lHlCCdldCCD#',
  '  #ll#HHHdc#cd#',
  '  #dd#CCCdD#dd#',
  '  #sw#CCDdD#ww#',
  '  #ww#BBBll#ww#',
  '   ##CCCCDDD##',
  '    #HHHCCCCD#',
  '    #CCCD#DDD#',
  '    #DDD# #DD#',
  '    #BBB# #BB#',
  '    #BBD# #DB#',
  '   #dBB#  #BBd#',
  '   #####  #####'
]
export function dockHand(k,ctx,role,x,y,z,flip=false,support) {
  if(!ctx.motion||!k.lod)return
  const [C,H,D,l]=dockHands[role],ink={'#':0x211923,C,H,D,l,d:0xa47956,B:0x4d3031,s:0xffdda9,w:0xd18259,c:0xce975a}
  const rows=shoreCrew.slice()
  if(role==='diver'||role==='rigger'){
    rows.splice(0,5,'      ######','    ##HHHCCC##','   #HHHHCCCCCD#','   #CCCDDDDDDD#',' ##HHHHHHCCCCCDD##')
  }else if(role==='porter'){
    rows.splice(0,5,'        ###','      ##BBB##','     #BBdBBBB#','    #BBBddddBB#','    #BBdBBBBBB#')
    rows.splice(12,6,'  #llClCCCCCCl#',' #llddddddddddl#',' #swdHHdCCCdCdw#',' #wwdCCdCCCdCds#','  #wdCCdCCCdCdw#','   #dddddddddd#')
  }
  const px=(role==='porter'?.97:.92)/rows.length
  k.contact(x,y+.02,z,.76,.53)
  ctx.motion({id:ctx.id+'/hands/'+x+'/'+z,pivot:[x,y+.023,z],draw(q){
    for(const [j,row] of rows.entries())for(const run of row.matchAll(/([^ ])\1*/g)){
      const n=run[0].length
      q.box('marble',(run.index+n/2-9)*px*(flip?-1:1),(rows.length-j-.5)*px,0,
        n*px,px,.003,0,0,0,ink[run[1]])
    }
  },update(group,t){
    group.scale.y=1+.012*sin(t*2.2+x*.68)
    if(group.userData.cutKind)return
    group.userData.cutKind='lot'
    if(support)group.userData.bridgeSupport=support
    for(const mesh of group.children){
      const paper=new MeshBasicMaterial({vertexColors:!mesh.isInstancedMesh,
        color:ctx.localHour>=18||ctx.localHour<6?0x706780:0x93868d})
      mesh.material=paper
      mesh.geometry.addEventListener('dispose',()=>paper.dispose())
      mesh.castShadow=false
      mesh.onBeforeRender=function(renderer,scene,camera){
        const m=camera.matrixWorld.elements
        this.matrixWorld.makeRotationY(Math.atan2(m[8],m[10]))
        this.matrixWorld.scale(group.scale).copyPosition(group.matrixWorld)
      }
    }
  }})
}
