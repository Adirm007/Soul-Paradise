"""Blender 4.5, --background --python tools/blender/interior_clusters_v4.py.
Optional -- <family> ... runs a local build for named families without publishing a manifest.
All measurements are Three.js metres. Only the final anchor transform moves local sockets.
"""
import hashlib
import json
import struct
import sys
from math import cos, sin, pi, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'web/world/scene-assets/models/interior/v4_clusters'
MANIFEST = HERE / 'v4_manifests/interior_clusters.json'
SOURCE = ROOT / 'docs/v4-map-overhaul/design-spec/data/assets.v4.json'
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import bpy
import common as c

S = (-1, 1)
X, Y, Z = (1,0,0), (0,1,0), (0,0,1)
oak, dark, cedar = 'wood','darkWood','cedarWood'
iron, brass, red = 'iron','brass','lacquerRed'
silk, linen, gold = 'brocade','linen','gold'
low = False
lights = []
sockets = {}


def box(x,y,z,w,h,d,m=oak,b=0):
    return c.box(m,(x,y,z),(w,h,d),m,0 if low else b,1)


def rod(a,b,r,m=iron,n=6):
    return c.beam(m,a,b,r,m,4 if low else n)


def disc(x,y,z,r,h,m,n=10):
    return c.cylinder(m,(x,y,z),r,h,m,6 if low else n)


def turn(x,y,z,m,profile,n=10):
    return c.lathe(m,(x,y,z),profile,m,6 if low else n)


def tilt(obj,a,axis=Y,at=None):
    c.rotate(obj,a,axis,at if at is not None else tuple(c.to_three(obj.location)))
    return obj


def ring(x,y,z,r,t,m,n=12):
    # Rectangular section with continuous open centre.
    vs,fs = [],[]
    for i in range(n):
        a = i*tau/n
        for dy,dr in ((-1,1),(1,1),(1,-1),(-1,-1)):
            vs.append((x+(r+t*.5*dr)*cos(a),y+t*.5*dy,z-(r+t*.5*dr)*sin(a)))
        for j in range(4):
            k = i*4+j
            q = i*4+(j+1)%4
            fs.append((k,(k+4)%(4*n),(q+4)%(4*n),q))
    return c.mesh('rim',vs,fs,m)


def light(x,y,z,kind='candle'):
    lights.append(dict(at=[x,y,z],kind=kind))


def table(x,y,z):
    sockets['tabletop'] = [x,y,z]


def bench(x,y,z,w,d,top=oak,leg=dark):
    # y is the top surface.
    box(x,y-.055,z,w,.11,d,top,.018)
    for s in S:
        box(x,y-.17,z+s*(d/2-.1),w-.14,.145,.075,leg)
        for t in S:
            u,v = x+s*(w/2-.115),z+t*(d/2-.105)
            box(u,(y-.11)/2,v,.11,y-.11,.11,leg,.009)
            if not low:
                box(u,.068,v,.13,.07,.13,brass)


def taper(x,y,z,w,d,h,tw,td,m):
    vs = [(x+i*a/2,y+b,z+j*f/2) for a,b,f in ((w,0,d),(tw,h,td))
          for i,j in ((-1,-1),(-1,1),(1,1),(1,-1))]
    return c.mesh('taper',vs,[(3,2,1,0),(4,5,6,7)]+
                  [(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)],m)


def bowl(x,y,z,r=.13,m='ceramicTile',n=10):
    turn(x,y,z,m,[(0,r*.44),(.14*r,r*.47),(.69*r,r),(.73*r,r*.85),(.3*r,.52*r)],n)


def bottle(x,y,z,h,m,n=8):
    turn(x,y,z,m,[(a*h,b*h) for a,b in ((0,.18),(.54,.19),(.7,.09),(.92,.085),(.94,.11),(1,.11))],n)
    disc(x,y+h*.4,z,.194*h,.23*h,'parchment',n)
    disc(x,y+h*1.025,z,.077*h,h*.06,oak,n)


def candle(x,y,z,h=.26):
    disc(x,y+.02,z,.087,.04,brass,8)
    disc(x,y+h*.5,z,.046,h,'plaster',8)
    turn(x,y+h,z,'light',[(0,.019),(.037,.038),(.116,.004)],6)
    light(x,y+h+.05,z)


def dining(k,w):
    if k=='round4':
        turn(0,0,0,dark,[(0,.39),(.09,.36),(.18,.155),(.45,.12),(.66,.29)],12)
        disc(0,.667,0,.785,.055,brass,20)
        disc(0,.75,0,.82,.11,oak,20)
        ring(0,.804,0,.729,.021,'parquet',20)
        table(0,.805,0)
        for i in range(4):
            a = i*pi/2+.14
            x,z = 1.145*cos(a),1.145*sin(a)
            for j in range(3):
                u,v = cos(a+j*tau/3),sin(a+j*tau/3)
                rod((x+.185*u,0,z+.185*v),(x+.12*u,.41,z+.12*v),.04,dark)
            disc(x,.4,z,.234,.08,oak)
            turn(x,.44,z,'velvet',[(0,.224),(.065,.211),(.079,.175)])
    elif k=='long8':
        bench(0,.82,0,2.34,1.05)
        box(0,.831,0,.68,.022,1.062,silk)
        table(0,.842,0)
        for s in S:
            for x,z in [(-.77,.868*s),(0,.915*s),(.77,.85*s),(1.49*s,0)]:
                disc(x,.405,z,.235,.09,cedar,12)
                for a in S:
                    box(x+a*.137,.18,z,.071,.36,.302,dark)
                box(x,.17,z,.3,.065,.08,oak)
        for s in S:
            bowl(s*.74,.82,-s*.208)
    elif k=='square4':
        bench(0,.78,0,1.45,1.45,'parquet')
        table(0,.78,0)
        for i in range(4):
            group = [box(0,.446,1.075,.512,.105,.5,'velvet',.025),
                     box(0,.922,1.29,.52,.129,.065,cedar,.018),
                     box(0,.704,1.29,.21,.312,.04,'rattan')]
            for s in S:
                group += [box(s*.205,.205,.89,.065,.41,.065,dark),
                          box(s*.205,.46,1.29,.07,.92,.07,dark)]
            c.rotate(group,i*pi/2, pivot=(0,0,0))
    elif k=='lowTable':
        box(0,.02,0,2.33,.04,2.37,'tatami')
        for s in S:
            box(s*1.12,.044,0,.07,.012,2.36,'yoimiFloorTatamiEdge')
            for t in S:
                tilt(box(.525*s,.113,t*.85,.62,.146,.54,silk if s==t else 'velvet',.065),s*t*.071)
        bench(0,.411,0,1.69,.965,'lacquer',red)
        table(0,.411,0)
        for s in S:
            box(.763*s,.413,0,.025,.008,.956,gold)
        bowl(.56,.411,0)
    elif k=='stoolRow':
        for i in range(4):
            x,z = (i-1.5)*.74,.08*sin(4*i)
            turn(x,0,z,'castIron',[(0,.263),(.06,.254),(.122,.071),(.646,.052),(.69,.194)],8)
            for s in S:
                rod((x,.24,z),(x+.2*s,.24,z),.02,brass)
            ring(x,.24,z,.2,.035,brass,8)
            turn(x,.68,z,'leather',[(0,.233),(.076,.245),(.121,.215)],10)
            disc(x,.695,z,.241,.02,brass)
    else:
        bench(0,.77,0,1.15,1.93,'marble')
        table(0,.77,0)
        for s in S:
            box(1.01*s,.211,0,.642,.422,2.1,dark,.03)
            box(1.01*s,.467,0,.66,.155,2.11,'leather',.058)
            box(1.31*s,.66,0,.13,1.28,2.17,oak,.026)
            for j in range(5):
                tilt(box(1.205*s,.864,(j-2)*.417,.154,.724,.412,'velvet',.049),-.084*s,Z)
            box(1.286*s,1.307,0,.2,.064,2.165,brass,.016)
        bottle(-.3,.77,-.66,.327,'stainedAmber')


def bedding(x,y,z,w,m):
    box(x,y+.084,z,w,.168,2.062,linen,.062)
    box(x,y+.19,z+.266,w+.044,.127,1.536,m,.049)
    box(x,y+.263,z-.362,w+.036,.051,.203,linen,.023)
    box(x,y+.257,z+.796,w+.048,.024,.091,silk)
    box(x,y+.246,z-.774,w*.77,.171,.394,'paper',.077)


def sleep(k,w):
    if k=='hammock':
        for s in S:
            box(0,.074,s*1.14,1.14,.148,.163,dark,.025)
            rod((0,.092,s*1.14),(0,1.59,s*1.23),.084,cedar,8)
            for t in S:
                rod((.424*t,.14,1.14*s),(0,.64,1.18*s),.038,iron)
            rod((-.516,1.018,.84*s),(.516,1.018,.84*s),.033,oak)
            for j in range(-2,3):
                rod((0,1.451,s*1.216),(.25*j,1.018,.84*s),.017,'ropeHemp',5)
        for x,d,m in [(-.5,.06,red),(-.44,.88,'canvas'),(.44,.06,red)]:
            vs = [(u,.461+.557*(j/6-1)**2+.54*u*u*(1-(j/6-1)**2),.14*(j-6))
                  for j in range(13) for u in [x+i*d/4 for i in range(5)]]
            c.mesh('sling',vs,[(a,a+5,a+6,a+1) for j in range(12) for i in range(4)
                                for a in [j*5+i]],m,double_sided=True,smooth=True)
        tilt(box(0,.727,-.446,.66,.155,.314,linen,.061),.54,X)
        return
    if k=='futon':
        for s in S:
            box(s*.536,.043,0,1.066,.086,2.36,'tatami')
            box(s*1.015,.087,0,.076,.018,2.36,'yoimiFloorTatamiEdge')
        bedding(-.164,.087,0,1.376,silk)
        for i in range(3):
            box(.804,.13+i*.086,-.607,.431,.086,.6,('linen',red,linen)[i],.028)
        return
    wide = k=='alcove'
    width = 1.76 if wide else 1.184
    height = dict(bunk=1.929,alcove=2.018,wardBed=2.17).get(k,1.028)
    for s in S:
        for t in S:
            h = height if t==-1 or k not in ('bedSide','wardBed') else .648
            box(s*width/2,h/2,1.087*t,.109,h,.109,dark,.012)
            disc(s*width/2,h,1.087*t,.088,.067,brass,8)
    box(0,height/2,-1.098,width,height,.086,'wainscot')
    for y in ([.338,1.463] if k=='bunk' else [.47]):
        box(0,y-.097,0,width,.194,2.18,cedar,.018)
        bedding(0,y,0,width-.056,'velvet' if k!='wardBed' else 'frost')
    if k=='bedSide':
        box(.99,.322,-.71,.653,.644,.67,oak,.025)
        box(.99,.686,-.71,.708,.084,.724,'marble',.015)
        table(.99,.728,-.71)
        for h in (.209,.471):
            box(.99,h,-.362,.567,.228,.04,dark)
            rod((.926,h,-.316),(1.054,h,-.316),.029,brass)
        box(0,.56,1.073,width,.19,.067,'wood')
    elif k=='bunk':
        for s in S:
            box(s*.607,1.858,-.267,.046,.127,1.652,dark)
            rod((.41+s*.225,.02,1.293),(.41+s*.225,1.718,1.122),.035,oak)
        for j in range(5):
            box(.41,.275+j*.29,1.27-.029*j,.488,.052,.112,cedar)
    elif wide:
        box(0,height,0,width+.22,.19,2.4,oak,.025)
        for s in S:
            box(s*.875,1.22,0,.1,1.52,2.17,'washiPanel')
            c.cloth('tie',(.715*s,1.23,1.164),.36,1.4,'velvet',folds=3,amplitude=.044,rows=4)
            box(.72*s,1.03,1.191,.366,.082,.121,gold)
        c.arch('valance',(0,1.683,1.153),1.664,.249,.119,.121,dark,steps=8)
    else:
        for s in S:
            rod((s*.87,0,1.08),(s*.87,2.17,1.08),.04,iron)
            rod((s*.87,2.17,1.08),(s*.59,2.17,-1.09),.031,iron)
            o = c.cloth('privacy',(s*.732,1.247,-.109),1.92,1.773,linen,folds=6,rows=4)
            tilt(o,pi/2-.128*s)
        rod((-.87,2.17,1.08),(.87,2.17,1.08),.031,iron)
        for a,b in ((.267,.077),(.077,.267)):
            box(0,1.324,-1.043,a,b,.04,red)


def hearth(x,z,w):
    box(x,.429,z,w,.858,1.04,'brick',.034)
    box(x,.9,z,w+.078,.104,1.12,'basalt',.022)
    box(x,.428,z+.536,w*.58,.426,.042,'soot')
    box(x,.34,z+.567,w*.45,.173,.034,'cinder')
    for j in range(5):
        u = x+(j-2)*w*.108
        box(u,.42,z+.597,.047,.427,.041,iron)
    light(x+.054*w,.42,z+.613,'furnace')


def kitchen(k,w):
    if k=='hearthHood':
        hearth(-.487,0,1.88)
        taper(-.487,1.735,0,2.016,1.14,.581,.742,.578,'copper')
        box(-.487,1.718,0,2.086,.11,1.19,'castIron',.021)
        box(-.487,2.407,0,.73,.23,.56,'sootStreak')
        for x in (-.94,-.056):
            disc(x,.986,0,.356,.07,'castIron',16)
            turn(x,1,0,'copper',[(0,.244),(.213,.277),(.239,.31),(.26,.27),(.299,.085)])
            disc(x,1.336,0,.073,.086,dark)
        bench(1.005,.92,0,1,1)
        table(1.005,.92,0)
        for s in S:
            box(-.487+s*.849,1.264,-.419,.119,.839,.109,iron)
    elif k=='cauldronLine':
        hearth(-.865,0,1.159)
        turn(-.865,.935,0,'castIron',[(0,.276),(.224,.481),(.564,.456),(.58,.49),(.63,.49),(.63,.423),(.512,.421)],16)
        disc(-.865,1.522,0,.434,.014,'stainedAmber',16)
        rod((-.92,1.52,0),(-.508,1.92,-.124),.032,cedar)
        bench(.618,.888,0,1.77,1.024,'tile')
        table(1.02,.888,0)
        for s in S:
            for j in range(3):
                bowl(.121,.888+.062*j,.24*s,.186,'ceramicTile',8)
    elif k=='sinkPump':
        box(0,.411,0,2.86,.822,1.024,'tile',.034)
        box(0,.841,0,2.95,.07,1.036,'slate')
        for s in S:
            box(0,.962,s*.486,3,.234,.149,'marble',.018)
        for x in (-1.409,0,1.409):
            box(x,.962,0,.167,.234,.861,'marble',.018)
        box(-.712,.935,0,1.24,.027,.838,'water')
        turn(0,1.078,-.284,'verdigrisCopper',[(0,.17),(.094,.132),(.141,.083),(.613,.091),(.682,.136),(.771,.079)])
        c.trim('spout',[(0,1.599,-.267),(-.29,1.599,-.267),(-.346,1.51,-.267),(-.346,1.394,-.267)],.081,.09,'copper')
        rod((0,1.826,-.284),(.786,1.49,-.284),.044,iron)
        rod((.558,1.59,-.284),(.804,1.478,-.284),.071,oak)
        for i in range(8):
            box(.205+i*.144,1.081,0,.108,.055,.89,cedar)
    elif k=='sobaCounter':
        bench(0,.92,0,3,1.151,cedar)
        table(.177,.92,.197)
        box(0,1.033,-.549,2.93,.239,.05,oak,.01)
        box(-.88,.953,.037,.847,.066,.761,'parquet',.018)
        rod((-1.37,1.064,.239),(-.414,1.064,.239),.041,dark)
        rod((-1.223,1.064,.239),(-.56,1.064,.239),.084,oak,12)
        box(-.88,1,-.047,.622,.028,.249,'paper')
        for j in range(1 if low else 4):
            bowl(1,.92+.062*j,.066,.278,'ceramicTile',14)
        if low:
            disc(1,1.21294,.066,.265,.192,'ceramicTile')
        else:
            for j in range(14):
                box(-1.155+j*.042,1.027,-.04,.034,.026,.227,linen,.006)
            for j in range(5):
                bowl(-1.142+.56*j,.92,-.322,.141,'lacquer',10)
            box(0,.261,0,2.82,.075,.914,oak,.012)
            for s in S:
                turn(s*.859,.299,0,'rattan',[(0,.252),(.313,.339),(.328,.314),(.06,.225)],14)
    else:
        box(0,.563,0,2.814,1.126,1.089,'brick',.023)
        box(0,1.13,0,3,.148,1.234,'copingStone',.023)
        box(0,1.455,-.061,2.74,.541,1,'brick')
        taper(0,1.723,-.061,2.74,1,.474,1.702,.822,'brick')
        box(-.308,2.308,-.161,.561,.244,.512,'soot')
        box(0,1.435,.457,1.517,.47,.052,'soot')
        box(0,1.306,.488,1.39,.149,.037,'cinder')
        c.arch('oven',(0,1.54,.485),1.657,.42,.17,.13,'sandstone',steps=3 if low else 12)
        for s in S:
            box(s*.827,1.369,.483,.17,.349,.138,'sandstone',.012)
            box(s*.675,.5,.555,.92,.566,.04,'soot')
        light(0,1.405,.553,'furnace')
        if not low:
            box(-.308,2.36,-.161,.621,.072,.584,'brick',.012)
            for j in range(11):
                a = pi*j/10
                tilt(box(.836*cos(a),1.54+.422*sin(a),.563,.197,.123,.045,'brick',.009),a,Z)
            for s in S:
                for j in range(7):
                    x = s*(.34+.215*(j%4)+.09*(j//4))
                    rod((x,.368+.214*(j//4),.52),(x,.368+.214*(j//4),.614),.107,cedar,8)
            for i in (-1,0,1):
                turn(i*.425,1.204,.405,'rattan',[(0,.18),(.11,.176),(.148,.107)],10)


def work(k,w):
    if k=='anvilForge':
        hearth(-.574,0,1.264)
        turn(-.574,.951,0,'basalt',[(0,.52),(.22,.573),(.22,.442),(.04,.367)],14)
        disc(-.574,1.067,0,.413,.056,'cinder',14)
        for i in range(5):
            tilt(box(-.574+.16*(i-2),1.154,.047,.132,.115,.183,'soot',.027),i)
        turn(.638,0,.12,'bark',[(0,.41),(.075,.379),(.648,.32)],10)
        for y in (.13,.56):
            disc(.638,y,.12,.379 if y<.2 else .346,.057,iron)
        taper(.638,.644,.12,.658,.453,.194,.343,.245,'castIron')
        taper(.638,.838,.12,.343,.245,.17,.733,.312,'castIron')
        box(.638,1.05,.12,.79,.104,.33,'rivetSteel',.012)
        tilt(turn(.238,1.022,.12,iron,[(0,.09),(.265,.014)],8),pi/2,Z)
        return
    if k=='draftTable':
        bench(0,.748,0,2.18,1.157)
        group = [c.box('slope',(0,.938,0),(2.38,.095,1.31),cedar,.021,1),
                 box(-.141,.994,0,1.72,.02,1.096,'parchment'),
                 c.box('lip',(0,1.029,.604),(2.34,.096,.055),dark,.013,1),
                 box(.973,1.029,0,.086,.071,1.205,brass)]
        for s in S:
            group.append(c.beam('roll',(s*.836,1.052,-.57),(s*.836,1.052,.568),.048,'paper',12))
        if not low:
            for x in (-.641,.496):
                group.append(box(x,1.012,.008,.018,.011,.935,'leather'))
            group += [ring(-.214,1.013,0,r,.013,brass,24) for r in (.167,.345,.438)]
            for i in range(8):
                a = i*pi/4
                group.append(rod((-.214,1.028,0),(-.214+.455*cos(a),1.028,.455*sin(a)),.007,'soot'))
            for s in S:
                for j in range(9):
                    group.append(box(.952,1.069,s*j*.062,.046,.014,.012,'soot'))
        c.rotate(group,.246,X,(0,.938,0))
        for s in S:
            rod((s*.96,.748,-.468),(s*.96,1.011,-.468),.043,brass)
        return
    bench(0,.87,0,2.358,1.214,'marble' if k in ('mortarBench','dissectTable') else oak)
    box(0,.22,-.3,2.197,.061,.41,dark)
    if k=='lathe':
        for s in S:
            box(0,.931,.227*s,2.2,.123,.124,'rivetSteel')
            box(.758*s,1.146,0,.261,.489,.619,'castIron',.032)
        rod((-1.078,1.263,0),(1.08,1.263,0),.064,brass)
        tilt(turn(-.639,1.263,0,cedar,[(i*.107,r) for i,r in enumerate(
            [.183,.18,.126,.087,.153,.132,.082,.081,.129,.169,.138,.138,.16])],10),-pi/2,Z)
        tilt(ring(1.035,1.263,0,.287,.051,iron),pi/2,Z)
        rod((1.035,.976,0),(1.035,1.55,0),.034,iron)
        rod((1.035,1.49,0),(1.19,1.49,0),.038,dark)
    elif k=='glassBench':
        turn(-.785,.87,-.057,'brick',[(0,.356),(.35,.317),(.518,.262),(.517,.208),(.344,.175)],14)
        disc(-.785,1.328,-.057,.216,.066,'cinder')
        light(-.785,1.38,-.057,'furnace')
        rod((-.584,1.293,.24),(1.124,1.122,.24),.027,iron)
        for x in (-.268,.867):
            box(x,1.054 if x<0 else 1.005,.24,.063,.38 if x<0 else .281,.373,brass)
        tilt(turn(-.57,1.293,.24,'stainedAmber',[(0,.047),(.085,.126),(.221,.143),(.292,.059)],12),1.47,Z)
        for i,m in enumerate(('glass','stainedGlass','crystal')):
            bottle(.042+i*.329,.87,-.265,.515-.086*i,m)
    elif k=='repairBench':
        box(0,1.293,-.533,2.302,.851,.087,'wainscot')
        for i in range(7):
            x = -.94+.309*i
            box(x,1.31,-.45,.053,.43+.098*sin(i),.063,'leather')
            if i%2:
                tilt(ring(x,1.53,-.443,.086,.031,brass,8),pi/2,X)
            else:
                box(x,1.53,-.448,.213,.114,.091,iron,.018)
        for x in (-.969,-.737):
            box(x,.971,.479,.125,.369,.225,'castIron',.018)
        rod((-1.184,.956,.48),(-.491,.956,.48),.035,brass)
        table(.328,.87,.087)
    elif k=='paperBench':
        box(-.248,.888,.041,1.45,.036,.921,'washiPanel')
        for s in S:
            box(-.248+s*.747,.93,.04,.058,.108,1.154,cedar)
            box(-.248,.93,.516*s+.04,1.451,.108,.043,cedar)
        for i in range(10):
            box(-.869+i*.139,.918,.041,.026,.023,.902,'bamboo')
        bowl(.85,.87,-.263,.239)
        for j in range(4):
            rod((.781+.03*j,.927,-.259),(.682+.111*j,1.51-.024*j,-.337),.015,'bamboo')
        for i in range(3):
            rod((.659+i*.164,.952,.025),(.659+i*.164,.952,.543),.082,'paper',10)
    elif k=='mortarBench':
        bowl(-.535,.87,.093,.429,'granite',16)
        rod((-.486,1.043,.128),(-.935,1.598,.137),.086,'marble',10)
        for j,m in enumerate(('glass','stainedAmber','frostedGlass','verdigrisCopper')):
            bottle(-.033+j*.327,.87,-.397,.419+.082*sin(j*2),m)
        table(.566,.87,.181)
    else:
        box(-.287,.908,0,1.586,.076,1.031,'leather')
        for s in S:
            box(-.287,.978,.48*s,1.55,.064,.051,brass)
        for j in range(5):
            x = -.897+.3*j
            tilt(ring(x,.998,.033,.119,.046,iron,10),j*.226)
            rod((x,.972,-.394),(x,.972,-.161),.033,'copper')
            box(x,1,.326,.164,.084,.119,'rivetSteel',.017)
        for j in range(3):
            x = .644+.175*j
            box(x,.921,.236,.073,.102,.434,oak,.016)
            box(x,.901,-.194,.106,.036,.431,iron,.011)


def storage(k,w):
    if k=='barrelRack':
        for s in S:
            box(s*1.403,.693,0,.133,1.386,.712,dark)
            box(0,.101,s*.28,2.857,.202,.116,cedar)
        for x,y in [(-.87,.606),(0,.606),(.87,.606),(-.435,1.371),(.435,1.371)]:
            tilt(turn(x,y,-.4,oak,[(0,.353),(.4,.427),(.8,.353)],10),pi/2,X)
            for s in S:
                rod((x,y,s*.299),(x,y,s*.359),.383,'castIron',10)
            rod((x,y-.181,.397),(x,y-.181,.497),.046,brass)
        return
    if k=='crateStack':
        for i,(x,y) in enumerate([(-.962,0),(0,0),(.962,0),(-.737,.671),(.253,.671),(-.334,1.342)]):
            group = [box(x,y+.335,0,.875,.653,.673,oak)]
            for s in S:
                group.append(box(x,y+.335+s*.291,0,.929,.089,.736,dark))
                group.append(box(x+s*.377,y+.335,0,.085,.558,.733,cedar))
            group.append(tilt(box(x,y+.329,.364,.813,.093,.047,cedar),.594*(-1)**i,Z))
            group.append(box(x+.223,y+.487,.384,.179,.124,.016,'parchment'))
            c.rotate(group,.093*sin(i*4),pivot=(x,y,0))
        return
    box(0,.092,0,3,.184,.797,dark,.014)
    if k in ('glassCase','displayIsland'):
        island = k=='displayIsland'
        h = 1.312 if island else 2.292
        box(0,.393,0,2.929,.52,.746,'wainscot',.013)
        for s in S:
            box(0,(h+.622)/2,.341*s,2.835,h-.622,.018,'glass')
            box(1.421*s,(h+.622)/2,0,.019,h-.622,.684,'glass')
            for t in S:
                box(1.431*s,h/2,.348*t,.053,h,.053,brass)
        for y in ([.652] if island else [.652,1.173,1.698]):
            box(0,y,0,2.93,.066,.733,'velvet')
            for i in range(4):
                x = -.99+i*.659
                disc(x,y+.094,0,.213,.124,brass,8)
                if island:
                    turn(x,y+.156,0,('crystal','stainedAmber','gold','stainedGlass')[i],
                         [(0,.061),(.183,.173),(.237,.156),(.343,.013)],8)
                else:
                    turn(x,y+.156,0,'stainedAmber' if i%2 else 'ceramicTile',
                         [(0,.109),(.142,.161),(.249,.052),(.299,.096)],6)
        box(0,h,0,3,.122,.798,oak,.021)
        box(0,h-.073,0,2.985,.024,.79,brass)
        if island:
            table(0,h+.061,0)
        return
    box(0,1.187,-.32,2.92,2.29,.086,'wainscot')
    for s in S:
        box(s*1.421,1.219,0,.114,2.22,.751,dark,.014)
    box(0,2.344,0,3,.153,.8,cedar,.023)
    if k=='drawerWall':
        for j in range(6):
            for i in range(4):
                x,y = (i-1.5)*.68,.359+j*.346
                z = .113 if (i,j) in [(0,3),(2,1)] else 0
                box(x,y,z,.659,.321,.702,cedar if (i+j)%3 else oak)
                box(x,y,z+.37,.263,.117,.05,brass)
                box(x,y,z+.403,.181,.064,.027,'parchment')
        return
    for j in range(1,4):
        box(0,.193+.519*j,0,2.787,.062,.751,oak)
    for i in (-1,1):
        box(i*.464,1.213,0,.071,2.136,.743,oak)
    for j in range(4):
        y = .224+.519*j
        for i in range(3):
            x = (i-1)*.918
            if k=='scrollRack':
                for a in range(2 if (j+i)%3 else 3):
                    u,v = x+(a-.89)*.247,y+.121
                    if a==2:
                        u,v = x-.097,y+.327
                    rod((u,v,-.269),(u,v,.375+.037*sin(i+j)),.119,'parchment',6)
                    rod((u,v,.319),(u,v,.431),.044,red if j%2 else dark,5)
            elif (j+i)%3:
                box(x-.139,y+.18,0,.533,.36,.63,'bookSpines')
                tilt(box(x+.228,y+.194,.035,.147,.38,.55,silk if j%2 else 'leather'),.179,Z)
            else:
                box(x,y+.14,0,.729,.28,.669,'rattan')
                box(x,y+.268,0,.765,.052,.708,'ropeHemp')
                box(x,y+.151,.349,.26,.076,.042,dark)


def ritual(k,w):
    if k=='pewRow':
        for z in (-.467,.47):
            box(0,.459,z,2.927,.118,.469,cedar,.019)
            tilt(c.box('back',(0,.759,z-.232),(2.851,.588,.079),oak,.021,1),-.123,X)
            box(0,1.049,z-.27,2.961,.081,.104,dark,.018)
            for s in S:
                box(1.372*s,.365,z,.129,.73,.563,dark,.035)
                box(1.372*s,.72,z,.157,.08,.608,cedar,.024)
                if low:
                    c.cylinder('finial',(s*1.375,.824,z-.239),.089,.15,brass,10)
                else:
                    for i in range(2):
                        x = s*(.306+.626*i)
                        box(x,.544,z+.03,.588,.052,.357,'velvet',.02)
                        c.arch('inlay',(x,.657,z-.167),.422,.284,.042,.046,brass,steps=6)
                    turn(s*1.375,.749,z-.239,brass,[(0,.046),(.083,.089),(.157,.041)],10)
        return
    if k=='candleRack':
        for i in range(3):
            h,z = .534+i*.335,.398-i*.399
            box(0,h/2,z,2.584,h,.365,'basalt')
            box(0,h,z,2.761,.086,.409,brass)
            for j in range(4):
                candle((j-1.5)*.646+.115*(-1)**i,h+.041,z,.188+.049*sin(i+4*j))
        return
    if k=='lectern':
        box(0,.069,0,1.191,.138,.914,'marble',.032)
        turn(0,.126,0,cedar,[(0,.373),(.16,.243),(.26,.287),(.71,.179),(.867,.386)],12)
        for y in (.344,.827):
            disc(0,y,0,.27,.054,gold,12)
        group = [box(0,1.021,0,1.28,.107,.871,dark,.029),
                 box(0,1.118,.387,1.242,.11,.059,brass)]
        for s in S:
            group.append(tilt(box(s*.233,1.146,0,.457,.12,.652,'paper',.016),s*.089,Z))
            for j in range(5):
                group.append(tilt(box(s*.233,1.211,.11-j*.064,.32,.01,.013,'parchment'),s*.089,Z))
        c.rotate(group,.335,X,(0,1.021,0))
        return
    if k=='altar':
        box(0,.115,0,2.964,.23,1.19,'granite',.033)
        box(0,.586,0,2.474,.717,.799,'marble',.044)
        box(0,1.014,0,2.785,.172,1.073,'marble',.038)
        box(0,.724,.557,.784,.763,.032,silk)
        box(0,1.114,0,.79,.028,1.13,silk)
        table(0,1.128,0)
        for s in S:
            candle(s*1.087,1.1,-.096,.344)
            if not low:
                for j in range(3):
                    x = s*(.545+j*.314)
                    turn(x,.23,.401,gold,[(0,.12),(.085,.12),(.147,.072),(.552,.072),(.62,.119),(.7,.124)],10)
                box(s*.348,.733,.581,.027,.744,.029,gold)
                box(s*.349,1.135,0,.027,.02,1.117,gold)
        tilt(ring(0,.717,.584,.229,.043,gold,8 if low else 24),pi/2,X)
        if low:
            box(0,.717,.601,.348,.057,.044,gold)
        else:
            for j in range(8):
                a = j*pi/4
                tilt(box(.164*cos(a),.717+.164*sin(a),.601,.18,.052,.044,gold,.013),a,Z)
    elif k=='kamidana':
        box(0,.152,0,2.846,.304,1.118,cedar,.036)
        box(0,.356,0,2.97,.115,1.18,red,.021)
        box(0,.942,-.294,1.642,1.073,.29,'washiPanel')
        for s in S:
            box(.838*s,.905,0,.122,1,.805,red,.018)
            box(.838*s,.491,0,.165,.139,.838,gold,.013)
            if not low:
                c.lattice('shrine',(.416*s,.934,-.112),.742,.917,.072,cedar,cols=4,rows=3,bevel=0)
                turn(s*1.16,.414,.177,'ceramicTile',[(0,.11),(.168,.16),(.299,.066),(.379,.091)],12)
                for j in range(3):
                    tilt(box(s*1.16+(j-1)*.074,.904,.166,.091,.32,.08,'leaf',.032),.39*(1-j),Z)
        box(0,1.396,0,2.141,.128,.986,red)
        c.roof('shrine',(0,1.411,0),2.45,1.136,.353,'yoimiBlackTile',tiles=2 if low else 12,rows=2 if low else 5,lift=.113)
        if not low:
            disc(0,.451,.29,.242,.083,brass,16)
            tilt(disc(0,.988,.048,.237,.05,gold,20),pi/2,X)
            tilt(disc(0,.988,.079,.203,.034,'crystal',20),pi/2,X)
    elif k=='offeringBox':
        box(0,.518,0,2.197,.922,1.037,red,.043)
        for h in (.091,.947):
            box(0,h,0,2.344,.155,1.179,dark,.028)
        box(0,1.023,0,2.061,.03,.877,'soot')
        for s in S:
            box(1.085*s,.511,0,.093,.781,1.083,brass,.012)
            if not low:
                for j in range(5):
                    for t in S:
                        rod((s*1.089,.236+j*.141,t*.539),(s*1.089,.236+j*.141,t*.575),.036,gold,8)
        for j in range(6 if low else 13):
            box((j/(5 if low else 12)-.5)*2,1.078,0,.098,.099,1.059,cedar,.015)
        if not low:
            tilt(ring(0,.51,.542,.283,.045,gold,24),pi/2,X)
            for j in range(6):
                a = j*pi/3
                tilt(box(.134*cos(a),.51+.134*sin(a),.54,.188,.112,.047,gold,.023),a,Z)
    else:
        box(0,.443,0,2.878,.886,.841,'wainscot',.04)
        box(0,.918,0,2.992,.125,1.139,dark,.017)
        box(0,1.492,-.33,2.767,1.18,.194,oak,.02)
        for i in range(-7,8):
            x,h = i*.18,1.241+.081*abs(i)+.243*cos(i*.89)
            if low:
                disc(x,.962+h*.5,-.152,.085,h,'brass',6)
            else:
                turn(x,.962,-.152,brass,[(0,.037),(.219,.047),(.28,.087),(h,.087),(h,.068),(h-.147,.068)],10)
                box(x,1.282,-.068,.096,.045,.017,'soot')
        box(0,1.058,.313,2.419,.154,.38,'paper')
        if not low:
            for i in range(31):
                box((i-15)*.077,1.139,.31,.013,.015,.387,'soot')
                if i%7 not in (0,3):
                    box((i-15)*.077,1.173,.226,.037,.081,.181,'obsidian')
            for s in S:
                box(s*1.312,1.064,.289,.188,.211,.47,oak,.026)


def service(k,w):
    board = k in ('jobBoard','oddsBoard')
    z = -.014 if board else -.372
    for s in S:
        box(s*1.375,1.11,z,.147,2.22,.163,dark,.021)
        box(s*1.375,.079,z,.283,.158,.742 if board else .252,brass,.022)
    box(0,2.184,z,2.989,.164,.242,oak,.018)
    box(0,2.081,z,2.906,.047,.19,brass)
    if board:
        job = k=='jobBoard'
        box(0,1.314,z,2.697,1.562,.115,'rattan' if job else 'felt')
        box(0,.536,z,2.956,.126,.229,oak)
        if job:
            for i in range(14):
                x,y = (i%7-3)*.364,1.011+.648*(i//7)+.081*cos(i*4)
                tilt(box(x,y,.069,.318,.458+.111*sin(i),.025,'paper' if i%3 else 'parchment'),.119*sin(3*i),Z)
                rod((x,y+.17,.08),(x,y+.17,.108),.025,red,6)
                for j in range(2):
                    box(x,y+.06-.054*j,.088,.185+.051*cos(i+j),.017,.012,'leather')
        else:
            for j in range(5):
                y = .735+.286*j
                box(0,y-.136,.059,2.684,.024,.05,oak)
                box(-.914,y,.065,.594,.12,.048,'parchment')
                for i in range(6):
                    box(-.31+i*.273,y,.083,.167,.18,.069,red if (i+j)%4 else gold)
                    box(-.31+i*.273,y,.129,.018*(1+(i*j+3)%6),.079,.025,'paper')
        return
    box(0,.466,.078,2.876,.932,.719,'wainscot',.027)
    box(0,.99,.051,3,.13,.915,'marble' if k=='nurseStation' else oak,.025)
    box(0,.153,.446,2.887,.081,.078,brass)
    table(.523,1.055,.175)
    if k=='reception':
        box(0,1.599,z,2.708,1.036,.075,cedar)
        for j in range(3):
            for i in range(6):
                x,y = (i-2.5)*.416,1.31+j*.304
                box(x,y+.101,-.301,.173,.079,.081,'parchment')
                if i+j!=4:
                    box(x,y-.019,-.274,.023,.131,.068,brass)
                    box(x+.022,y-.082,-.269,.063,.026,.068,gold)
        turn(-.914,1.055,.173,brass,[(0,.171),(.036,.177),(.144,.091),(.157,.029),(.226,.041)],12)
    elif k=='nurseStation':
        box(0,1.56,z,2.697,1.053,.1,'plaster')
        for a,b in ((.446,.143),(.143,.446)):
            box(0,1.659,-.301,a,b,.061,red)
        for s in S:
            for y in (1.103,1.592):
                box(s*.892,y,-.261,.812,.065,.244,oak)
                for j in range(3):
                    box(s*.892+.229*(j-1),y+.166,-.251,.203,.284,.217,'frostedGlass' if j%2 else 'stainedAmber')
                    box(s*.892+.229*(j-1),y+.326,-.251,.122,.055,.13,brass)
                    box(s*.892+.229*(j-1),y+.161,-.135,.164,.086,.017,'parchment')
    elif k=='rationWindow':
        for s in S:
            box(s*1.014,1.579,z,.578,1.03,.124,'shoji')
            c.cloth('flag',(s*.675,1.888,-.299),1.307,.375,'canvas',folds=4,rows=3,amplitude=.044)
        for i in range(3):
            bowl(-.843,1.055+.071*i,.15,.216)
    else:
        ticket = k=='ticketWindow'
        if ticket:
            box(0,1.822,z,2.618,.48,.112,'frostedGlass')
            for s in S:
                box(s*.959,1.328,z,.736,.56,.112,'frostedGlass')
            c.arch('wicket',(0,1.194,z+.06),1.229,.447,.071,.086,brass)
            box(-.935,1.111,.173,.478,.112,.362,'leather',.024)
            box(-.919,1.191,.172,.456,.051,.338,'paper')
        else:
            for i in range(-9,10):
                h = 1.073 if abs(i)>2 else .672
                rod((i*.14,2.099-h,z),(i*.14,2.099,z),.025,brass,8)
                tilt(box(i*.14,1.798,z,.103,.103,.066,brass),pi/4,Z)
            box(0,1.463,z,2.643,.073,.095,iron)
            c.arch('wicket',(0,1.115,z),.826,.336,.069,.09,brass,steps=6)


def bath(k,w):
    if k=='steamTiers':
        for i in range(3):
            z,h = 1.07-1.07*i,.339*(1+i)
            for s in S:
                box(s*1.446,h/2,z,.187,h,1.049,dark)
            box(0,h-.134,z+.426,3.478,.156,.084,cedar)
            for j in range(7):
                box(0,h,z+(j-3)*.15,3.562,.076,.139,cedar if j%3 else oak,.012)
        for s in S:
            box(1.47*s,.831,-1.611,.137,1.662,.106,dark)
        for j in range(3):
            box(0,1.233+.179*j,-1.586,3.473,.142,.091,cedar,.017)
        for i in range(3):
            box(.932,1.104+i*.091,-1.096,.619,.091,.483,linen,.029)
        return
    if k in ('roundPool','tubBath'):
        tub = k=='tubBath'
        r,h,m,n = (.962,.93,cedar,20) if tub else (1.92,.74,'glazedTile',28)
        turn(0,0,0,m,[(0,r*.932),(.93*h,r),(h,r),(h,r-.159),(.14,r-.188)],n)
        disc(0,h-.129,0,r-.149,.041,'water',n)
        for y,a in ((.164,r*.949),(h-.146,r*.999)):
            ring(0,y,0,a,.049,'castIron' if tub else 'marble',n)
        if tub:
            for i in range(n):
                a = i*tau/n
                rod((.896*cos(a),.012,.896*sin(a)),(.961*cos(a),h,.961*sin(a)),.012,dark,4)
            box(0,h+.042,.354,1.906,.084,.259,oak,.016)
            bowl(.593,h+.083,.337,.122,'rattan')
        else:
            for i in range(12):
                a = pi*i/6
                tilt(box(1.835*cos(a),h+.013,1.835*sin(a),.18,.038,.154,'marble'),-a)
            for i in range(2):
                box(0,.118+.125*i,1.985-i*.156,1.287,.236+.25*i,.418,'stone',.034)
        return
    cold = k=='coldPlunge'
    width,depth,h = (2.07,3.287,.984) if cold else (3.804,3.343,.609)
    for s in S:
        for y,a,b,m in [(h/2,h,.311,'stone' if cold else 'tile'),(h,.114,.36,'copingStone')]:
            box((width-.311)*s/2,y,0,b,a,depth,m,.021)
            box(0,y,(depth-.311)*s/2,width-.605,a,b,m,.021)
        box((width-.311)*s/2,h+.062,0,.053,.022,depth,'glazedTile')
    box(0,h-.124,0,width-.561,.074,depth-.558,'water')
    box(0,.063,0,width-.487,.126,depth-.485,'basalt')
    if k=='cascadePool':
        for i in range(3):
            y,z = .844+i*.293,-.706-i*.437
            box(0,y/2,z,2.832,y,.533,'retainAshlar',.023)
            box(0,y,z,2.981,.106,.557,'glazedTile',.023)
            for s in S:
                box(1.259*s,y+.104,z,.338,.316,.521,'stone',.041)
            box(0,y+.064,z,2.167,.047,.594,'water')
            box(0,y-.11,z+.283,2.163,.354,.047,'water')
        for i in range(4):
            box(1.493,.106+.09*i,.923-.397*i,.725,.212+.18*i,.426,cedar,.021)
    elif cold:
        for s in S:
            x = .379*s
            for z in (.9,1.496):
                rod((x,.429,z),(x,1.473,z),.052,'rivetSteel')
            rod((x,1.473,.9),(x,1.473,1.496),.052,'rivetSteel')
        for i in range(3):
            box(0,.705+.179*i,.9,.766,.048,.164,cedar)
    else:
        for i in range(2):
            box(0,.105+i*.093,1.924-.212*i,2.27,.21+i*.186,.47,'stone',.027)
        for s in S:
            for i in range(7):
                box(1.786*s,.694,(i-3)*.424,.163,.034,.156,'yoimiBlackTile',.013)
            for i in range(5):
                box((i-2)*.55,.339,1.67*s,.433,.247,.041,'glazedTile')
        turn(-1.747,.656,-1.152,'bamboo',[(0,.105),(.63,.105),(.649,.117),(.747,.116)],10)
        rod((-1.747,1.26,-1.152),(-1.102,1.161,-.688),.084,'bamboo')
        rod((-1.102,1.161,-.688),(-1.102,.449,-.688),.05,'water')
        for j in range(3):
            box(1.719,.715+j*.095,.875,.374,.1,.637,linen,.032)


def hanging(k,w):
    if k=='chandelier':
        disc(0,-.054,0,.167,.108,brass,12)
        turn(0,-1.324,0,'bronze',[(0,.036),(.142,.152),(.207,.139),(.262,.073),
                                  (.483,.066),(.621,.154),(.72,.061), (1.26,.038)],10)
        ring(0,-1.034,0,.688,.093,brass,18)
        for i in range(6):
            a = i*pi/3
            x,z = .688*cos(a),.688*sin(a)
            rod((0,-1.031,0),(x,-1.031,z),.033,'bronze')
            if i%2==0:
                rod((0,-.187,0),(x,-.994,z),.021,brass)
            candle(x,-.994,z,.198)
            turn(x,-1.387,z,'crystal',[(0,.006),(.163,.071),(.311,.019)],6)
    elif k=='lanternString':
        def point(i):
            return (i*.482,-.42+.046*i*i,.068*sin(i))
        for i in range(-3,3):
            rod(point(i),point(i+1),.018,'ropeHemp')
        for i in range(-2,3):
            x,y,z = point(i)
            rod((x,y,z),(x,y-.169,z),.019,dark)
            turn(x,y-.631,z,'stainedAmber' if i%2 else 'light',
                 [(0,.127),(.097,.192),(.378,.192),(.473,.127)],10)
            for h in (.157,.645):
                disc(x,y-h,z,.145,.054,red,8)
            for h in (.272,.501):
                disc(x,y-h,z,.196,.019,'bamboo',10)
            rod((x,y-.656,z),(x,y-.836,z),.026,red)
            light(x,y-.397,z,'candle')
    elif k=='trophy':
        tilt(disc(0,-.572,0,.53,.123,'wainscot',10),pi/2,X)
        tilt(disc(0,-.572,.067,.434,.056,'leather',10),pi/2,X)
        tilt(turn(0,-.502,.094,'bark',[(0,.242),(.271,.325),(.477,.214),(.791,.151)],8),2.092,X)
        rod((0,-.849,.716),(0,-.892,.803),.122,'obsidian',8)
        for s in S:
            rod((s*.161,-.657,.484),(s*.222,-.667,.503),.054,'stainedAmber',8)
            tilt(box(.34*s,-.443,.317,.376,.128,.144,'leather',.047),s*.557,Z)
            line = [(.132,-.501),(.446,-.207),(.801,-.113),(.996,.117),(1.049,.412)]
            for j,((x,y),(a,b)) in enumerate(zip(line,line[1:])):
                rod((s*x,y,.238),(s*a,b,.238),.076-.013*j,'sandstone',7)
                if j in (1,2):
                    rod((s*x,y,.238),(s*x*.861,y+.384,.287),.039,'sandstone')
    elif k=='net':
        def knot(i,j):
            return ((i-4)*.341+(j%2)*.142,-j*.201-.413*(1-((i-4)/4)**2),.188*sin(j*.62))
        for i in range(9):
            for j in range(5):
                for a in (i,i+(-1 if j%2==0 else 1)):
                    if 0<=a<9:
                        rod(knot(i,j),knot(a,j+1),.014,'ropeHemp',4)
            if i%2==0:
                disc(*knot(i,5),.074,.109,'copperPatina',6)
        rod(knot(0,0),knot(8,0),.024,oak)
        for i in range(8):
            rod(knot(i,0),knot(i+1,0),.025,'ropeHemp',5)
    elif k=='laundry':
        rod((-1.496,0,0),(1.496,0,0),.026,'ropeHemp')
        for j,m in enumerate((linen,'canvas','velvet','paper')):
            x,h = (j-1.5)*.718,.71+.183*j
            c.cloth('linen',(x,-h/2,0),.628,h,m,folds=3,rows=4,sag=.037,amplitude=.037)
            for s in S:
                box(x+.242*s,-.021,0,.043,.126,.075,cedar)
    elif k=='banner':
        rod((-.804,0,0),(.804,0,0),.039,brass)
        box(0,-.808,0,1.24,1.616,.056,silk)
        for s in S:
            box(s*.532,-.792,.036,.053,1.584,.028,gold)
            tilt(box(s*.212,-1.599,0,.61,.61,.044,'velvet'),pi/4,Z)
        tilt(ring(0,-.76,.061,.351,.039,gold,20),pi/2,X)
        for j in range(8):
            a = pi*j/4
            tilt(box(.206*cos(a),-.76+.206*sin(a),.069,.284,.086,.046,gold,.02),a,Z)
        for x in (-.476,0,.476):
            turn(x,-2.123+.239*(x==0),.02,gold,[(0,.058),(.168,.024),(.401,.02)],6)
    else:
        rod((-1.344,0,0),(1.344,0,0),.041,brass)
        for s in S:
            c.cloth('velvet',(.837*s,-.935,0),.779,1.849,'velvet',folds=5,rows=6)
            box(.837*s,-1.25,.084,.771,.095,.149,silk,.027)
        c.cloth('swag',(0,-.212,.143),2.502,.424,silk,folds=8,rows=4,sag=.292)


def decor(k,w):
    if k=='drinks':
        bottle(-.137,0,-.093,.399,'stainedAmber',12)
        for x,z in ((.128,-.048),(-.048,.148)):
            turn(x,0,z,'glass',[(0,.068),(.019,.068),(.024,.017),(.121,.015),
                                (.15,.065),(.239,.071),(.24,.059),(.157,.051)],12)
            disc(x,.197,z,.06,.012,red)
    elif k=='candles':
        turn(0,0,0,'bronze',[(0,.192),(.031,.188),(.081,.041),(.253,.033),(.28,.072)],12)
        for i in (-1,0,1):
            h = .181 if i else .276
            if i:
                c.trim('arm',[(0,.124,0),(i*.152,.124,0),(.184*i,.181,0)],.036,.036,brass)
            candle(i*.183,h,0,.149+.031*i)
    elif k=='books':
        for i,m in enumerate(('leather',red,'felt','brocade')):
            h = .04+.081*i
            group = [box(0,h,0,.367,.062,.302,'paper'),
                     box(-.184,h,0,.036,.077,.328,m,.008)]
            for s in S:
                group += [box(0,h+.035*s,0,.4,.01,.325,m),box(-.203,h,.102*s,.009,.077,.031,gold)]
            c.rotate(group,.16*sin(i*3.76),pivot=(0,h,0))
        disc(.16,.365,-.098,.049,.082,'obsidian',10)
        disc(.16,.407,-.098,.042,.017,brass,10)
        rod((.16,.418,-.098),(.073,.617,-.085),.009,cedar)
        tilt(box(.061,.613,-.086,.031,.132,.015,linen,.007),.436,Z)
    elif k=='ledgerScale':
        box(0,.025,.079,.48,.05,.328,'leather',.011)
        box(0,.058,.08,.454,.021,.305,'paper')
        box(0,.071,.098,.018,.009,.311,'parchment')
        disc(0,.024,-.167,.103,.048,brass)
        rod((0,.041,-.167),(0,.397,-.167),.018,brass)
        rod((-.195,.31,-.167),(.195,.37,-.167),.014,brass)
        for s in S:
            h = .34+s*.03
            bowl(.191*s,h-.196,-.167,.086,'copper')
            for t in S:
                rod((s*.191,h,-.167),(s*.191+t*.08,h-.138,-.167),.006,brass)
            for j in range(6):
                box(s*.117,.071,-.027+j*.041,.151,.007,.009,'leather')
    elif k=='teaSet':
        box(0,.023,0,.571,.046,.527,'lacquer',.014)
        turn(-.079,.046,-.089,'ceramicTile',[(0,.094),(.062,.126),(.159,.101),(.185,.064)],14)
        disc(-.079,.243,-.089,.073,.027,'glazedTile')
        disc(-.079,.278,-.089,.029,.047,brass)
        tilt(ring(-.193,.169,-.089,.068,.022,'ceramicTile'),pi/2,X)
        rod((.005,.133,-.089),(.141,.266,-.089),.032,'ceramicTile')
        for i in (-1,0,1):
            bowl(.171*i,.046,.128,.075,'ceramicTile')
            disc(.171*i,.089,.128,.059,.01,'stainedAmber')
    elif k=='vials':
        box(0,.023,0,.563,.046,.443,dark,.009)
        for j,m in enumerate(('crystal','stainedGlass','glass','stainedAmber','frostedGlass','verdigrisCopper')):
            bottle((j%3-1)*.177,.046,(j//3-.5)*.212,.386-.168*(j//3)+.042*sin(j),m)
    elif k=='partsTray':
        box(0,.022,0,.568,.044,.464,'rivetSteel',.011)
        for s in S:
            box(.261*s,.063,0,.021,.071,.441,iron)
            box(0,.063,.212*s,.514,.071,.021,iron)
        for i in range(3):
            x,z = .144*(i-1),.082*(-1)**i
            ring(x,.063,z,.068,.032,brass,10)
            for j in range(8):
                a = pi*j/4
                tilt(box(x+.081*cos(a),.062,z+.081*sin(a),.032,.026,.031,brass),-a)
            rod((x-.041,.062,-z),(x+.053,.062,-z),.018,iron)
            rod((x-.058,.062,-z),(x-.036,.062,-z),.032,'copper')
    else:
        box(0,.008,0,.416,.016,.451,'parchment')
        for s in S:
            rod((s*.205,.048,-.251),(s*.205,.048,.251),.048,'paper',12)
            rod((s*.205,.048,-.284),(s*.205,.048,.284),.019,oak,8)
        ring(-.044,.018,-.036,.108,.008,'leather',20)
        for i in range(4):
            tilt(box(-.044,.025,-.036,.241,.005,.008,'leather'),i*pi/4)
        disc(.084,.039,.118,.087,.05,brass,14)
        disc(.084,.066,.118,.072,.009,'paper',14)
        tilt(box(.084,.078,.118,.123,.013,.021,red),.731)


def shell(k,w):
    # Openings cut all the way through. The facing side carries mouldings.
    def panel(x,width):
        box(x,1.6,0,width,3.2,.184,'plaster')
        box(x,.45,.093,width,.883,.052,'wainscot')
        for h in (.076,.93,2.867):
            box(x,h,.109,width,.105,.081,dark)
        for j in range(max(1,round(width/.49))):
            box(x+width*((j+.5)/max(1,round(width/.49))-.5),.503,.129,.046,.739,.04,cedar)
    if k in ('wall','corner'):
        panel(0,w)
        if k=='corner':
            before = set(bpy.context.scene.objects)
            panel(0,w-.242)
            for o in set(bpy.context.scene.objects)-before:
                o.location += c.to_blender((0,0,(w-.242)/2))
                o.location.x -= w/2-.15
                tilt(o,pi/2,Y,(-w/2+.15,c.to_three(o.location).y,(w-.242)/2))
            box(-w/2+.15,1.6,.068,.3,3.2,.319,'timberFrame',.017)
    else:
        door = k in ('doorWall','archWall')
        span = (1.28 if w==2 else 2.14) if door else w-.764
        half = span/2
        for s in S:
            panel(s*(w+span)/4,(w-span)/2)
        height = 2.202 if door else 2.569
        if k=='archWall':
            rise = .652 if w==2 else .774
            height = 1.967+rise
            for i in range(16):
                a,b = pi*i/16,pi*(i+1)/16
                x,u = half*cos(a),half*cos(b)
                y,v = 1.967+rise*sin(a),1.967+rise*sin(b)
                p = [(x,y),(u,v),(u,2.959),(x,2.959)]
                vs = [(q,r,z) for z in (-.092,.092) for q,r in p]
                c.mesh('haunch',vs,[(0,1,2,3),(7,6,5,4),(0,4,5,1)],'plaster')
            c.arch('archivolt',(0,1.967,.024),span+.111,rise+.053,.13,.252,'stone',steps=8)
            box(0,height+.077,.074,.182,.237,.15,'copingStone',.014)
            for s in S:
                box(s*(half+.067),.984,0,.134,1.968,.297,'stone')
                box(s*(half+.067),1.925,0,.234,.141,.3,'copingStone')
            height = 2.959
        else:
            for s in S:
                box(s*(half+.055),height/2,0,.11,height,.282,oak)
            box(0,height+.083,0,span+.367,.166,.3,dark)
            box(0,height+.172,.118,span+.431,.042,.054,brass)
        box(0,(3.2+height)/2,0,span,3.2-height,.184,'plaster')
        if door:
            sockets['clearWidth'] = span
            sockets['clearHeight'] = 1.967 if k=='archWall' else 2.202
        else:
            bay = k=='bayWall'
            z = -.415 if bay else 0
            box(0,.473,0,span,.946,.181,'wainscot')
            box(0,.932,z/2,span+.332,.135,.299-z,cedar,.014)
            box(0,1.761,z,span,1.56,.038,'stainedAmber' if bay else 'daylight')
            c.lattice('lights',(0,1.761,z+.044),span,1.594,.068,oak,cols=int(w*1.5),rows=3,bar=.046,bevel=0)
            if bay:
                box(0,2.604,z/2,span+.169,.139,.179-z,dark)
                for s in S:
                    box(s*half,1.761,z/2,.058,1.657,-z,'stainedGlass')
                    box(s*half,1.761,z,.092,1.679,.094,dark)
                    for j in range(2):
                        box(s*half,1.504+.515*j,z/2,.092,.059,-z,oak)
    for s in S:
        box(s*(w/2-.063),1.6,.01,.126,3.2,.254,'timberFrame')
    box(0,3.109,0,w,.182,.3,'timberFrame')


BUILD = dict(diningCluster=(dining,'refectory'),sleepCluster=(sleep,'bed.t2'),
             kitchenCluster=(kitchen,'hearth'),workCluster=(work,'table.t2'),
             storageCluster=(storage,'displayShelf'),ritualCluster=(ritual,'altar'),
             serviceCluster=(service,'reception'),bathCluster=(bath,'cedarBath'),
             hangingDecor=(hanging,'pennant'),tableDecor=(decor,'shelfClutter'),
             shellModule=(shell,'wall.timber'))
FALLBACK = dict(chandelier='chandelier.t2',lanternString='hallPendant',candles='candelabra',
                doorWall='door',archWall='arch.stone',wardBed='wardBed',organ='piano.t2')


def rounded(p):
    return [round(float(a),6) for a in p]


def export(spec,coarse=False):
    global low
    low = coarse
    lights.clear()
    sockets.clear()
    c.reset(42)
    fn,_ = BUILD[spec['family']]
    fn(spec['variant'],spec['dims'][0])
    anchor = spec['anchor']
    ceiling = anchor=='ceiling-center'
    dg = bpy.context.evaluated_depsgraph_get()
    if 'tabletop' in sockets:
        # The host must support the whole 60 cm square, with room above for the tallest accessory.
        x,y,z = sockets['tabletop']
        for i in range(-3,4):
            for j in range(-3,4):
                p = c.to_blender((x+i*.1,y+.7,z+j*.1))
                hit,location,*_ = bpy.context.scene.ray_cast(dg,p,c.to_blender((0,-1,0)),distance=.701)
                assert hit and abs(location.z-y)<.0001,(spec['id'],i,j,location,y)
    points = [c.to_three(o.matrix_world @ v.co) for obj in bpy.context.scene.objects
              for o in [obj.evaluated_get(dg)] for v in o.data.vertices]
    a,b = [list(map(f,zip(*points))) for f in (min,max)]
    offset = [-(a[0]+b[0])/2,-b[1] if ceiling else -a[1],
              -a[2] if anchor=='wall-back-center' else -b[2] if anchor=='ground-front-center' else -(a[2]+b[2])/2]
    for o in bpy.context.scene.objects:
        o.location += c.to_blender(offset)
    def transform(p):
        return rounded([x+y for x,y in zip(p,offset)])
    extra = sockets.copy()
    if 'tabletop' in extra:
        extra['tabletop'] = transform(extra['tabletop'])
    extra['lights'] = [dict(kind=l['kind'],at=transform(l['at'])) for l in lights]
    if ceiling:
        extra.update(noPick=True,layer=2)
    path = OUT/spec['lod1' if low else 'file']
    info = c.export_glb(path,ground=not ceiling,name=spec['id']+('.lod1' if low else ''),
                        max_bytes=1500000)
    blob = path.read_bytes()
    meta = json.loads(blob[20:20+struct.unpack_from('<I',blob,12)[0]])
    assert struct.unpack_from('<4sII',blob)==(b'glTF',2,len(blob))
    primitives = meta['meshes'][0]['primitives']
    assert sum(meta['accessors'][p['indices']]['count'] for p in primitives)==3*info['triangles']
    assert all(set(p['attributes'])=={'POSITION','NORMAL','TEXCOORD_0','COLOR_0'} for p in primitives)
    assert all(name in c.ALL_MATERIALS for name in info['materials'])
    bounds = list(map(rounded,info['bounds']))
    a,b = bounds
    assert abs(b[1] if ceiling else a[1])<.0001
    assert abs(a[2] if anchor=='wall-back-center' else b[2] if anchor=='ground-front-center' else a[2]+b[2])<.0001
    assert abs(a[0]+b[0])<.0001
    return dict(file='v4_clusters/'+path.name,sha256=hashlib.sha256(blob).hexdigest(),
                bytes=len(blob)),info,extra,bounds


def build():
    only = set(sys.argv[sys.argv.index('--')+1:]) if '--' in sys.argv else set()
    source = json.loads(SOURCE.read_text(encoding='utf8'))['assets']
    rows = [s for s in source if s['kit']=='interior' and s['family'] in BUILD]
    assert len(rows)==79 and sum(bool(s['lod1']) for s in rows)==8
    assets,errors = {},[]
    for row in rows:
        family,key = row['family'],row['variant']
        if only and not only.intersection((family,key,row['id'])):
            continue
        main,info,extra,bounds = export(row)
        a,b = bounds
        n,m = info['triangles'],0
        entry = dict(**main,part=None,tier=2,variant=key,family=family,nominalDimensions=row['dims'],
                     dimensions=rounded([v-u for u,v in zip(a,b)]),bounds=bounds,
                     centerXZ=rounded([(a[i]+b[i])/2 for i in (0,2)]),anchor=row['anchor'],
                     materials=info['materials'],triangles=dict(lod0=n),collider=row['collider'],
                     walk=row['walk'],pivots=[],usedBy=[],**extra,
                     fallback='interior.'+FALLBACK.get(key,BUILD[family][1]))
        if row['lod1']:
            lod,li,_,lb = export(row,True)
            m = li['triangles']
            entry['lod1'] = dict(**lod,materials=li['materials'],bounds=lb,
                                 dimensions=rounded([v-u for u,v in zip(*lb)]))
            entry['triangles']['lod1'] = m
            if m>n*.4 or any(abs(u-v)>.0001 for p,q in zip(bounds,lb) for u,v in zip(p,q)):
                errors.append((key,n,m,bounds,lb))
        elif n>1500:
            errors.append((key,n))
        if family in ('tableDecor','hangingDecor'):
            assert entry['collider']=='none'
        if key in ('chandelier','lanternString'):
            assert len(entry['lights'])==(6 if key=='chandelier' else 5)
        assets[row['id']] = entry
        print(row['id'],n,m,entry['dimensions'],flush=True)
    assert assets and not errors,errors
    if only:
        return
    files = [f for entry in assets.values() for f in (entry,entry.get('lod1')) if f]
    assert len({v['sha256'] for v in files})==87
    assert set(p.name for p in OUT.glob('*.glb'))=={Path(v['file']).name for v in files}
    for file in files:
        assert hashlib.sha256((OUT.parent/file['file']).read_bytes()).hexdigest()==file['sha256']
    manifest = dict(version=1,kit='interior',up='+Y',front='+Z',unit='m',assets=assets)
    MANIFEST.parent.mkdir(exist_ok=True)
    MANIFEST.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
    print('PASS 79 clusters, 8 LOD1, 87 distinct SHA-256')


if __name__=='__main__':
    build()
