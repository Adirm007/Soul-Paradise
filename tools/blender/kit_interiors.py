"""Original interiors. From Soul Paradise run blender -b -P tools/blender/kit_interiors.py
The walking plane is y=0 (including room shells). +Z is the viewing side.
Append -- --modules to rebuild only the multi-room additions.
"""
import hashlib
import json
import re
import struct
import sys
from math import cos, sin, pi, tau, sqrt, isfinite
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as c
import bpy

ROOT = Path(__file__).resolve().parents[2] / "web/world/scene-assets"
OUT = ROOT / "models/interior"
PAIR = (-1, 1)
WOOD, DARK, GOLD, METAL = 'cedarWood', 'darkWood', 'brass', 'iron'
CLOTH, WHITE = 'velvet', 'plaster'
PARTS = """chandelier fireplace casinoTable roulette lecture anatomy cabinet bath
bookcase piano chair table bed furniture""".split()


def box(m, x, y, z, w, h, d, radius=.018):
    return c.box(m, (x,y,z), (w,h,d), m, radius, 2)


def rail(m,x,y,z,w,h,d,radius=.01,*,tenon=False):
    # Milled stock. Two quarter-rounds (2 segments), flush rear and miter ends.
    # A continuous UV strip over the face prevents seams on narrow highlights.
    length = max(w,h,d)
    if length == w:
        u,v = h/2,d/2
        def at(a,b,t): return x+t,y+a,z+b
    elif length == d:
        u,v = w/2,h/2
        def at(a,b,t): return x+a,y+b,z+t
    else:
        u,v = w/2,d/2
        def at(a,b,t): return x-a,y+t,z+b
    r = min(radius,u*.96,v*.96)
    k = r*(1-sqrt(.5))
    profile = [(u,-v),(u,v-r),(u-k,v-k),(u-r,v),(-u+r,v),(-u+k,v-k),(-u,v-r),(-u,-v)]
    pts = [at(a,b,t) for t in (-length/2,length/2) for a,b in profile]
    faces = [(i,i+1,i+9,i+8) for i in range(7)]
    faces.append((7,0,8,15))
    if not tenon:  # Ends are buried in matching mortises.
        faces.extend([tuple(reversed(range(8))),tuple(range(8,16))])
    ob = c.mesh("profile",pts,faces,m,smooth=True)
    ob["cloth_grid"] = [7,1]
    for face in ob.data.polygons[7:]:
        face.use_smooth = False
    # Match a weighted normal modifier without breaking the swept UV strip.
    # The broad surfaces own the tangent at each side of the roundover.
    data = ob.data
    normal = [p.normal.copy() for p in data.polygons]
    nx,ny,nz = normal[0],normal[3],normal[6]
    section = [nx,nx,(nx+ny).normalized(),ny,ny,(ny+nz).normalized(),nz,nz]
    data.normals_split_custom_set([section[i%8] if p.index<7 else normal[p.index]
                                  for p in data.polygons for i in p.vertices])
    return ob


def turn(m,x,y,z,profile,n=12):
    # Tangent shoulders and beads are part of the lathed profile.
    return c.lathe(m,(x,y,z),profile,m,n,smooth=True)


def disk(m,x,y,z,r,h,n=12):
    return turn(m,x,y,z,[(-h/2,r),(h/2,r)],n)


def rod(m,a,b,r,n=8):
    obj = c.beam(m,a,b,r,m,n)
    for face in obj.data.polygons[2:]:
        face.use_smooth = True
    return obj


def loop(m,x,y,z,r,t,n=24,vertical=False):
    verts, faces = [], []
    for i in range(n):
        a = tau*i/n
        for j in range(4):
            b = tau*j/4
            u,v,l = (r+t*cos(b))*cos(a),t*sin(b),(r+t*cos(b))*sin(a)
            verts.append((x+u,y+l,z-v) if vertical else (x+u,y+v,z+l))
        for j in range(4):
            p,q = 4*i+j,4*i+(j+1)%4
            faces.append((p,q,(q+4)%(4*n),(p+4)%(4*n)))
    return c.mesh('filigree',verts,faces,m,smooth=True)


def applique(m,x,y,z,w,h,diamond=False,flat=False):
    # Inlaid metal, marquetry or cloth: no box or side wall.
    outline = [(0,-1),(1,0),(0,1),(-1,0)] if diamond else [(-1,-1),(1,-1),(1,1),(-1,1)]
    verts = [(x+u*w/2,y,z-v*h/2) if flat else (x+u*w/2,y+v*h/2,z) for u,v in outline]
    return c.mesh("inlay",verts,[(0,1,2,3)],m)


def border(m,x,y,z,w,d,b):
    for s in PAIR:
        applique(m,x,y,z+s*(d-b)/2,w,b,flat=True)
        applique(m,x+s*(w-b)/2,y,z,b,d-2*b,flat=True)


def pillar(x,z,h,r=.066,m=DARK,n=8):
    turn(m,x,0,z,[(a*h,b*r) for a,b in (
        (0,.82),(.02,1),(.09,1),(.12,.67),(.46,.55),(.61,1.16),
        (.68,1.21),(.75,.79),(.83,.72),(.87,1.14),(1,1.14))],n)


def bottle(x,y,z,h,m='copperPatina',n=8):
    turn(m,x,y,z,[(a*h,b*h) for a,b in (
        (0,.19),(.055,.235),(.58,.235),(.74,.105),(.92,.11))],n)
    disk(GOLD,x,y+.94*h,z,h*.128,h*.12,n)
    applique('parchment',x,y+.36*h,z+.236*h,.265*h,.22*h)


def bed(ward=False):
    w = 1.32 if ward else 1.6
    frame = METAL if ward else DARK
    for s in PAIR:
        for t in PAIR:
            x,z = s*(w/2-.055),t*1.045
            h = 2.35 if ward else (.74 if t>0 else 1.02)
            turn(frame,x,0,z,[(0,.049),(.04,.055),(.13,.031),(.3,.05),(.46,.045),
                               (.49,.032),(h-.03,.032),(h,.048)],8)
            turn(GOLD,x,h,z,[(0,.047),(.023,.055),(.063,.037),(.08,.01)],8)
        rail(frame,s*(w/2-.054),.375,0,.087,.148,2.08)
    box(WHITE,0,.5,0,w-.14,.21,2.04,.03)
    rail(frame,0,.66,-1.042,w-.1,.61,.064,.026)
    rail('wainscot' if not ward else 'marble',0,.718,-1.005,w-.23,.355,.04)
    rail(GOLD,0,.97,-1.042,w-.11,.05,.09)
    rail(frame,0,.466,1.03,w-.14,.18,.076)
    for s in PAIR:
        pillow = box(WHITE, s*(w-.22)/4,.675,-.721,(w-.26)/2,.161,.44,.03)
        c.rotate(pillow,.19,(1,0,0),(0,.675,-.721))
    # Quilt wraps both edges of the mattress. Uneven hem and puckered folds.
    cols,rows = 22,8
    verts = []
    for j in range(rows+1):
        v = j/rows
        for i in range(cols+1):
            u = i/cols*2-1
            a = min(1,abs(u)*1.23)
            x = (w/2-.047)*a*(1 if u>0 else -1)
            y = .656-.205*max(0,(abs(u)-.75)*4)**2+.013*sin(21*u+3*v)+.012*cos(14*v+u*6)
            verts.append((x,y,1.018-v*1.425+.017*cos(6*u)))
    quilt = c.mesh("eiderdown",verts,c._grid(cols,rows),WHITE if ward else CLOTH,smooth=True,double_sided=True)
    quilt["cloth_grid"] = [cols,rows]
    rail('parchment',0,.679,-.338,w-.152,.066,.174,.03)
    if ward:
        for s in PAIR:
            rod(GOLD,(s*.606,2.345,-1.05),(s*.606,2.345,1.05),.024)
            rod(GOLD,(-.606,2.345,s*1.05),(.606,2.345,s*1.05),.024)
            panel = c.cloth("drawn linen",(s*.606,1.323,-.599),.883,2.02,WHITE,
                            folds=5,rows=5,amplitude=.043,sag=.055)
            c.rotate(panel,s*pi/2,pivot=(s*.606,0,-.599))
        c.cloth("front pelmet",(0,2.236,1.041),1.192,.196,WHITE,
                folds=7,rows=2,amplitude=.035,sag=.129)
        for s in PAIR:
            for t in PAIR:
                disk(GOLD,s*.605,2.293,t*1.045,.055,.055,8)
            for i in range(3):
                rod(GOLD,(s*.605,2.358,-1+i*.407),(s*.605,2.244,-1+i*.407),.021,6)
        c.cloth("scalloped pelmet",(0,2.243,-1.045),1.19,.206,WHITE,
                folds=8,rows=2,amplitude=.03,sag=.095)
    else:
        rail('carpet',0,.684,.721,w-.113,.057,.335)
        for z in (.595,.849):
            applique(GOLD,0,.714,z,w-.18,.024,flat=True)


def curtain(w):
    n = round(w*6)
    rod(GOLD,(-w/2,2.334,0),(w/2,2.334,0),.028,12)
    for i in range(n+1):
        x = (w-.08)*(i/n-.5)
        rod(DARK,(x,2.37,0),(x,2.242,0),.021,6)
    for s in PAIR:
        panel = c.cloth("damask",(s*w*.24,1.197,0),w*.474,2.18,WHITE,
                        folds=round(n/2),rows=10,amplitude=.066,sag=.068)
        for vert in panel.data.vertices:
            # Let the outer hems gather towards the tiebacks.
            u = vert.co.z
            vert.co.x += s*w*.021*max(0,1-(u+.24)**2*1.65)**2
    c.cloth("swag",(0,2.212,.073),w-.04,.21,'parchment',folds=n,
            rows=3,amplitude=.037,sag=.155)


def mezzanine():
    # y=0 deck datum. The joists project another 0.21 m below the slab.
    box(DARK,0,-.125,0,4,.25,2.4,.02)
    for s in PAIR:
        rail(WOOD,0,-.148,s*1.19,4,.107,.046)
        rail(GOLD,0,-.061,s*1.19,4,.028,.052)
    for i in range(-2,3):
        rail(WOOD,i*.868,-.344,0,.16,.232,2.388,.018)
        for s in PAIR:
            rail(GOLD,i*.868,-.358,s*1.127,.17,.22,.044)
            applique(METAL,i*.868,-.35,s*1.195,.08,.08,True)


def baluster():
    rail(DARK,0,.067,0,.153,.134,.153)
    rail(DARK,0,.926,0,.15,.148,.15)
    turn(WOOD,0,0,0,[(.13,.071),(.155,.08),(.18,.071),(.193,.045),(.24,.036),
          (.288,.043),(.41,.081),(.452,.087),(.49,.078),(.54,.044),(.564,.05),
          (.583,.05),(.607,.032),(.736,.036),(.803,.062),(.822,.073),(.86,.073)],16)
    for y,r in ((.195,.058),(.57,.056),(.814,.071)):
        loop(GOLD,0,y,0,r,.01,12)


def trolley():
    for s in PAIR:
        for t in PAIR:
            x,z = s*.411,t*.218
            rod(METAL,(x-.027,.074,z),(x+.027,.074,z),.074,12)
            rod(GOLD,(x-.039,.074,z),(x+.039,.074,z),.037)
            rod(GOLD,(x,.082,z),(x,.934,z),.022)
        rod(GOLD,(s*.411,.917,-.218),(s*.411,.917,.218),.024)
    for y in (.23,.787):
        rail('marble',0,y,0,.9,.046,.52)
        for s in PAIR:
            rail('copperPatina',0,y+.028,s*.251,.9,.072,.026)
    for i,m in enumerate(('copperPatina','copper','obsidian')):
        bottle(-.295+i*.194,.81,-.072,.32-i*.033,m)
    for i in range(3):
        rail(WHITE,.095,.289+.072*i,0,.5,.072,.33,.024)
    turn(WHITE,.269,.81,.039,[(0,.07),(.022,.085),(.117,.119),(.125,.11),(.042,.081)],16)


def candle(x,y,z,h=.21):
    turn(GOLD,x,y,z,[(0,.027),(.036,.08),(.052,.08)],6)
    disk(WHITE,x,y+.049+h/2,z,.04,h,6)
    turn("light",x,y+h+.045,z,[(0,.022),(.043,.05),(.085,.039),(.169,.004)],6)


def chandelier():
    turn(GOLD,0,-1.5,0,[(0,.01),(.122,.105),(.194,.068),(.26,.139),
         (.369,.164),(.43,.084),(.8,.038),(1,.063),(1.102,.105),(1.17,.034),
         (1.395,.031),(1.465,.152),(1.5,.149)])
    loop('bronze',0,-1.076,0,.762,.056,20)
    for i in range(8):
        a = i*pi/4
        def point(r,y):
            return r*cos(a),y,r*sin(a)
        if i%2==0:
            rod(GOLD,point(.073,-.389),point(.762,-1.071),.018,6)
        rod(GOLD,point(.121,-1.181),point(.765,-1.077),.024,6)
        rod(GOLD,point(.753,-1.076),point(.918,-1.004),.032,6)
        candle(*point(.918,-1.024),.17)
        turn("crystal",*point(.758,-1.324),[(0,.005),(.135,.059),(.202,.019)],5)


def shade(x,y,z,r,h):
    # Two rings of piping, alternating pleats and scallops, with a separate wick.
    steps = 32
    verts = []
    for j,(f,scale) in enumerate(((0,1),(.13,.91),(.8,.61),(1,.58))):
        for i in range(steps):
            a = tau*i/steps
            rr = r*scale*(.92 if i%2 else 1)
            verts.append((x+rr*cos(a),y+h*f-(.021 if i%4==2 and not j else 0),z-rr*sin(a)))
    faces = [(i,k,k+steps,i+steps) for i in range(steps*3)
             for k in [(i//steps)*steps+(i+1)%steps]]
    c.mesh("pleated silk",verts,faces,'paper',double_sided=True)
    for yy,s in ((y,.987),(y+h,.562)):
        loop(GOLD,x,yy,z,r*s,.014,16)
    turn("light",x,y-.037,z,[(0,.03),(.071,.087),(.127,.071),(.191,.015)])
    for i in range(3):
        a = i*tau/3
        rod(GOLD,(x,y+h*.48,z),(x+r*.56*cos(a),y+h,z+r*.56*sin(a)),.01,6)


def shade_lamp():
    turn('bronze',0,0,0,[(0,.215),(.021,.245),(.065,.24),(.107,.133),(.14,.122),
                         (.183,.076),(.225,.068),(.241,.04),(1.248,.04),(1.317,.078),
                         (1.361,.06),(1.412,.029),(1.64,.021)],20)
    for y,r in ((.119,.123),(.244,.057),(1.232,.055),(1.307,.078)):
        loop(GOLD,0,y,0,r,.014,12)
    shade(0,1.385,0,.305,.405)


def wall_lamp():
    rail(DARK,0,.321,-.179,.189,.603,.07,.027)
    for y in (.116,.542):
        rod(GOLD,(0,y,-.145),(0,y,-.094),.065,10)
    scroll = c.trim("scroll",[(x,y,0) for x,y in ((-.146,.125),(.062,.178),(.129,.235),
        (.129,.29),(.09,.343),(.067,.403),(.067,.56))],.038,.036,GOLD,.01)
    c.rotate(scroll,-pi/2)
    shade(0,.43,.067,.151,.231)


def candelabra():
    turn('bronze',0,0,0,[(0,.149),(.035,.155),(.075,.088),(.111,.063),(.151,.044),
        (.232,.063),(.26,.056),(.302,.026),(.413,.024),(.496,.056),(.54,.028)],16)
    candle(0,.536,0,.247)
    for s in PAIR:
        c.trim('acanthus',[(x*s,y,0) for x,y in ((0,.261),(.102,.214),(.184,.21),
               (.254,.264),(.261,.333),(.226,.367),(.221,.424))],.046,.039,GOLD,.01)
        candle(.221*s,.41,0)


def fireplace():
    box('granite',0,.097,0,2.4,.194,1,.027)
    rail('soot',0,.81,-.356,2.14,1.36,.19)
    box('marble',0,1.614,-.058,2.38,.172,.86,.027)
    rail(GOLD,0,1.508,-.062,2.265,.079,.715)
    rail('granite',0,1.36,-.067,2.146,.275,.613)
    for s in PAIR:
        x = s*.926
        rail('stone',x,.752,-.07,.381,1.14,.648,.024)
        turn("marble",x,.194,.274,[(0,.125),(.173,.145),(.241,.113),(.917,.103),(1.054,.146)],8)
        for y in (.289,1.241):
            rail(GOLD,x,y,.277,.339,.119,.296)
        rod(WOOD,(-.607,.24,.14*s),(.607,.351,-.14*s),.085,10)
    c.arch("mantel",(0,.942,.22),1.56,.319,.144,.162,"marble",steps=6,bevel=0)
    loop(GOLD,0,1.371,.277,.11,.022,16,True)
    for i in range(-3,4):
        z = .057*cos(i*3)
        h = .569-abs(i)*.076+.05*cos(i*5)
        fire = turn("cinder" if i%2 else "light",i*.141,.336,z,
             [(0,.085),(.115,.135),(h*.58,.096),(h,.006)],7)
        c.rotate(fire,.26*sin(i*2),(0,0,1),(i*.141,.34,0))
        rod(METAL,(i*.193,.186,.394),(i*.193,.547,.394),.019)
    rod(METAL,(-.69,.454,.394),(.69,.454,.394),.034)


def rug(n):
    w,d = ((1.42,2.2),(2.6,1.62),(1.34,4.2))[n-1]
    base,edge = [(CLOTH,'parchment'),('carpet',GOLD),('carpet','lacquer')][n-1]
    rail(base,0,.017,0,w,.034,d,.014)
    border(edge,0,.035,0,w-.06,d-.06,.025)
    border(edge,0,.035,0,w-.27,d-.27,.023)
    for i in range(3 if n==3 else 1):
        z = (i-1)*1.15 if n==3 else 0
        for j,m in enumerate((edge,DARK,edge,base,edge)):
            s = (1,.89,.71,.64,.235)[j]
            applique(m,0,.035+j*.001,z,(w-.43)*s,min(d-.46,1.45)*s,True,True)
    for side in PAIR:
        for i in range(15):
            applique(edge,side*(w*.5-.097),.036,(d-.218)*(i/14-.5),.062,.085,True,True)
            applique("parchment",(w-.085)*(i/14-.5),.014,side*(d/2+.029),.031,.084,flat=True)


def shoji():
    rail("shoji",0,1.041,0,1.18,2.072,.032)
    for i in range(6):
        rail(WOOD,(i-2.5)*.23,1.043,.021,.044 if i in (0,5) else .024,2.086,.07)
    for i in range(9):
        rail(WOOD,0,.308+.22*i,.024,1.175,.028,.045)
    rail(WOOD,0,.154,.017,1.2,.308,.084)
    for s in PAIR:
        rail(DARK,0,1.042+s*1.011,.013,1.2,.062,.101)
    rail(METAL,.514,.906,.051,.059,.221,.04)


def tatami():
    box("bamboo",0,.029,0,.91,.058,1.82)
    for s in PAIR:
        rail(DARK,s*.425,.032,0,.06,.064,1.82)
        for i in range(21):
            applique('copperPatina',s*.425,.065,(i-10)*.085,.04,.046,True,True)


def kotatsu():
    box('lacquer',0,.388,0,1.18,.075,.884,.028)
    border(GOLD,0,.427,0,1.109,.813,.017)
    n = 64
    verts,faces = [],[]
    for j,(y,r) in enumerate(((.016,1),(.083,.96),(.237,.788),(.37,.666))):
        for i in range(n):
            a = i*tau/n
            f = r*(1+.045*sin(a*14))/(abs(sin(a))**7+abs(cos(a))**7)**(1/7)
            verts.append((.89*f*cos(a),y+.012*cos(a*14),-.69*f*sin(a)))
            if j:
                p,q = (j-1)*n+i,(j-1)*n+(i+1)%n
                faces.append((p,q,q+n,p+n))
    c.mesh("futon",verts,faces,"carpet",double_sided=True,smooth=True)
    turn("marble",.18,.426,0,[(0,.052),(.106,.076),(.106,.06),(.019,.051)])
    disk('bronze',.18,.508,0,.061,.012)


def books(x,y,z,count,step,seed):
    # Chamfered bindings, pale page blocks and gilt spine banding.
    colors = [CLOTH,'copperPatina',DARK,'lacquer','bronze']
    for i in range(count):
        a = seed+17*i
        xx,hh,zz = x+i*step,.275+.061*cos(a),z+.026*sin(a)
        w = step*.925
        # Continuous folded jacket with rounded spine corners, open pages on top.
        outline = [(-.5,-.14),(-.5,.111),(-.463,.132),(-.37,.141),
                   (.37,.141),(.463,.132),(.5,.111),(.5,-.14)]
        v = [(xx+u*w,y+t,zz+d) for t in (0,hh) for u,d in outline]
        binding = c.mesh("binding",v,[(k,k+1,k+9,k+8) for k in range(7)]+[tuple(range(8,16))],
                         colors[a%5],smooth=True)
        binding["cloth_grid"] = [7,1]
        binding.data.polygons[-1].use_smooth = False
        applique("parchment",xx,y+hh+.001,zz,w*.8,.238,flat=True)
        for t in (.23,.79):
            applique(GOLD,xx,y+hh*t,zz+.142,w*.71,.014)


def case(mode):
    small = mode=="medicineCabinet"
    jars = mode!="bookcase"
    w,h,d = (1.14,1.588,.476) if small else (2,2.5,.6)
    frame = 'copperPatina' if small else DARK
    rail(frame,0,h/2,-d/2+.048,w-.13,h-.134,.068)
    for s in PAIR:
        rail(frame,s*(w/2-.085),h/2,-.02,.112,h-.09,d-.09,.019)
        rail(GOLD,s*(w/2-.085),h/2,d/2-.063,.038,h-.18,.036)
        rail(WOOD,0,h/2+s*(h/2-.068),0,w,.136,d,.02)
        rail(GOLD,0,h/2+s*(h/2-.148),0,w-.093,.029,d-.03)
    count = 3 if small else 5
    step = (h-.31)/count
    for j in range(count):
        y = .157+step*j
        if j:
            rail(WOOD,0,y-.029,0,w-.245,.058,d-.137)
        if jars:
            for i in range(3 if small else 4):
                bottle((i-(1 if small else 1.5))*(.265 if small else .411),y,0,
                       .271+.07*cos(i*2+j*7),['obsidian','copperPatina','marble','bronze'][(i+j)%4],6)
        else:
            books(-.724,y,.039,10,.161,13*j)
    if jars:
        for s in PAIR:
            rail('glass',s*(w/4-.025),h/2,d/2-.06,w/2-.16,h-.33,.025)
            rail(frame,s*.021,h/2,d/2-.042,.042,h-.309,.063)
            rod(GOLD,(s*.068,h*.445,d/2-.059),(s*.068,h*.445,d/2+.009),.037,10)


def clutter():
    books(-.537,0,-.024,4,.1,12)
    for x,z,h,m in ((.026,.075,.31,'copper'),(.221,-.059,.405,'copperPatina'),(.469,.002,.287,'marble')):
        bottle(x,0,z,h,m,12)
    disk('parchment',.482,.329,.018,.069,.085)
    disk(GOLD,.482,.379,.018,.074,.025)


def chair():
    for s in PAIR:
        for t in PAIR:
            pillar(s*.241,t*.228,.436,.042,WOOD)
        rail(DARK,s*.244,.742,-.25,.067,.63,.069)
        rail(WOOD,s*.242,.205,0,.04,.043,.456)
        disk(GOLD,s*.244,1.064,-.25,.046,.072)
    box(DARK,0,.449,0,.6,.097,.58)
    box(CLOTH,0,.527,0,.536,.084,.521,.03)
    box(CLOTH,0,.825,-.249,.444,.317,.072,.03)
    rail(WOOD,0,.651,-.247,.471,.053,.081)
    c.arch("crest",(0,.964,-.25),.49,.083,.07,.083,WOOD,steps=4,bevel=.012)
    applique(GOLD,0,.828,-.209,.086,.144,True)


def table():
    for s in PAIR:
        for t in PAIR:
            pillar(s*.719,t*.393,.807,.071,WOOD,12)
            disk(GOLD,s*.719,.592,t*.393,.081,.048)
        rail(DARK,0,.736,s*.398,1.372,.156,.065)
        rail(WOOD,s*.719,.282,0,.065,.068,.794)
    rail(DARK,0,.257,0,1.444,.073,.067)
    box(WOOD,0,.848,0,1.7,.104,1,.026)
    border(GOLD,0,.901,0,1.622,.922,.017)
    for s in PAIR:
        for t in PAIR:
            applique(GOLD,s*.727,.902,t*.386,.1,.092,True,True)


def furniture():
    # Four place settings around an oval pedestal table.
    turn(DARK,0,0,0,[(0,.33),(.052,.39),(.114,.324),(.207,.128),
          (.35,.112),(.5,.21),(.604,.161),(.672,.136),(.778,.316)],16)
    disk(GOLD,0,.214,0,.145,.053)
    disk(WOOD,0,.806,0,.78,.106,32)
    loop(GOLD,0,.858,0,.69,.015)
    for i in range(4):
        a = i*pi/2
        parts = [rail(WOOD,x,.241,z,.056,.482,.056) for x in (-.203,.203) for z in (.819,1.155)]
        parts += [rail(WOOD,0,.459,.982,.518,.086,.518),
                  rail(CLOTH,0,.526,.982,.483,.065,.481),
                  rail(WOOD,0,.796,1.193,.429,.55,.065),
                  rail(CLOTH,0,.852,1.229,.355,.294,.047),
                  rail(GOLD,0,1.067,1.193,.476,.066,.077)]
        c.rotate(parts,a)
        disk('marble',.476*cos(a),.877,.476*sin(a),.144,.033)
    bottle(0,.86,0,.24)


def casino():
    for s in PAIR:
        pillar(.969*s,0,.804,.155,DARK,12)
        disk(GOLD,.969*s,.112,0,.195,.081)
        rail(GOLD,0,.896,s*.706,2.972,.108,.069)
        rail(WOOD,s*1.462,.874,0,.076,.139,1.381)
    box(WOOD,0,.794,0,3,.16,1.5,.029)
    box(CLOTH,0,.883,0,2.891,.048,1.408)
    for i in range(-2,3):
        loop(GOLD,i*.507,.911,.352,.147,.011,14)
        card = rail("parchment",i*.506,.92,.032,.139,.024,.197)
        c.rotate(card,i*.105,pivot=(i*.506,.92,.032))
        applique('lacquer',i*.506,.933,.032,.069,.077,True,True)
        for j in range(1+(i+2)%3):
            disk("lacquer" if j%2 else GOLD,i*.221,.918+j*.025,-.324,.071,.025,10)


def roulette():
    turn(DARK,0,0,0,[(0,.516),(.044,.54),(.104,.491),(.194,.305),(.345,.261),
           (.492,.372),(.62,.323),(.721,.61),(.855,.798),(.944,.792),(.956,.703),(.878,.639)],36)
    loop(GOLD,0,.934,0,.757,.042,32)
    loop('bronze',0,.936,0,.393,.03)
    for i in range(37):
        a,b = (tau*(i+t)/37 for t in (.04,.96))
        verts = [(r*cos(t),y,r*sin(t)) for r,t,y in
                 ((.418,a,.928),(.418,b,.928),(.704,b,.953),(.704,a,.953))]
        c.mesh("pocket",verts,[(0,1,2,3)],"copperPatina" if not i else ("lacquer" if i%2 else 'obsidian'))
        rod(GOLD,verts[0],verts[3],.011,4)
    turn(GOLD,0,0,0,[(.877,.37),(.937,.286),(1.104,.073),(1.15,.061),(1.2,.019)],16)
    for s in PAIR:
        rod(GOLD,(-.189,1.139,s*.189),(.189,1.139,-s*.189),.027)
    disk(WHITE,.567,.976,.03,.047,.068)


def lecture():
    rail(DARK,0,1.481,-2.419,4.77,2.238,.162)
    rail('slate',0,1.494,-2.323,4.49,1.98,.076)
    rail(WOOD,0,.492,-2.238,4.631,.065,.191)
    for i in range(3):
        rod(WHITE,(.141*i,.551,-2.221),(.141*i+.106,.551,-2.201),.019)
        z = -.423+1.167*i
        y = .228*(i+1)
        rail('stone',0,y/2,z,6,y,1.168)
        rail(WOOD,0,y+.022,z,6,.044,1.166)
        for s in PAIR:
            x = 1.691*s
            for t in PAIR:
                for a,h in ((-.313,.75),(.291,.381)):
                    rod(METAL,(x+t*.878,y,z+a),(x+t*.878,y+h,z+a),.049,6)
            rail(WOOD,x,y+.774,z-.313,2.179,.087,.451)
            rail(DARK,x,y+.426,z+.291,2.139,.09,.31)
            for t in PAIR:
                applique("parchment",x+t*.451,y+.819,z-.308,.462,.279,flat=True)
    rail(WOOD,0,.501,-1.446,1.084,1.002,.518)
    rail(DARK,0,1.042,-1.446,1.228,.096,.662)
    rail('parchment',0,1.118,-1.446,.637,.061,.455)


def anatomy():
    for s in PAIR:
        for t in PAIR:
            pillar(.823*s,.363*t,.901,.059,METAL)
        rail('bronze',0,.991,s*.467,2,.069,.058)
        rail('bronze',s*.972,.991,0,.056,.069,.879)
    box("marble",0,.914,0,2,.131,1,.028)
    rail("slate",-.447,1.003,-.041,.726,.045,.449)
    for i in range(3):
        z = -.166+.121*i
        rod(DARK,(-.73,1.05,z),(-.498,1.05,z),.026)
        rod("iron",(-.498,1.05,z),(-.173+i*.046,1.05,z),.015)
    loop('iron',.703,.982,.084,.064,.012,16)
    c.trim('swan neck',[(x,y,-.342) for x,y in ((.844,.98),(.844,1.29),
           (.812,1.359),(.74,1.38),(.577,1.38),(.526,1.311),(.526,1.246))],.049,.054,'copper',.01)


def bath():
    rail('basalt',0,.086,0,4,.172,3,.025)
    rail("water",0,.356,0,3.57,.058,2.561)
    for s in PAIR:
        rail("stone",0,.32,s*1.361,4,.371,.259)
        rail("stone",s*1.859,.32,0,.26,.371,2.477)
        for i in range(7):
            rail("marble",(i-3)*.571,.543,s*1.337,.56,.092,.326)
        for i in range(4):
            rail("marble",s*1.837,.543,(i-1.5)*.586,.324,.092,.572)
        rail(WOOD,s*.16,.782,-1.147,.062,.16,.68)
    rail('granite',0,.704,-1.359,.519,.298,.247)
    rail(WOOD,0,.731,-1.146,.329,.076,.676)
    rod("glass",(0,.798,-.839),(0,.371,-.707),.082)
    for r in (.149,.294):
        loop("glass",0,.388,-.696,r,.012,16)
    turn(WOOD,1.697,.589,1.274,[(0,.126),(.305,.171),(.311,.144),(.032,.123)],16)
    for y in (.655,.841):
        loop("copper",1.697,y,1.274,.141+(y-.655)*.167,.012,14)
    for i in range(3):
        rail(WHITE,-1.375,.634+i*.083,1.331,.579,.089,.296,.029)


def piano():
    # Bent rim, strings and raised lid use the same asymmetrical grand outline.
    contour = [(-.984,.58),(.984,.58),(.984,.143),(.962,.029),(.902,-.049),
               (.627,-.146),(.416,-.251),(.293,-.41),(.211,-.632),(.089,-.824),
               (-.063,-.929),(-.262,-.996),(-.526,-.996),(-.757,-.906),
               (-.896,-.753),(-.984,-.483)]
    def shell(m,y,h):
        n = len(contour)
        verts = [(x,k,z) for k in (y,y+h) for x,z in contour]
        faces = [tuple(reversed(range(n))),tuple(range(n,2*n))]
        faces.extend((i,j,j+n,i+n) for i in range(n) for j in [(i+1)%n])
        return c.mesh("bent rim",verts,faces,m,.015 if m!="brass" else 0)
    shell("obsidian",.736,.263)
    shell(GOLD,.992,.044)
    lid = shell("obsidian",1.041,.052)
    c.rotate(lid,.38,(0,0,1),(-.977,1.041,0))
    for x,z in ((-.581,-.663),(-.816,.515),(.816,.515)):
        pillar(x,z,.745,.068,'obsidian')
        disk(GOLD,x,.081,z,.083,.079)
    for i in range(16):
        x = -.825+.101*i
        rod("copper",(x,1.05,.468),(x,1.05,-.759+.71*(i/15)**2),.009,6)
    rod(GOLD,(.63,1.046,.213),(.728,1.728,.213),.021)
    rail('obsidian',0,.748,.788,2,.12,.424)
    rail(GOLD,0,.756,.992,1.96,.039,.034)
    rail("marble",0,.851,.794,1.823,.09,.376)
    for i in range(1,36):
        x = (i-18)*.05
        applique('obsidian',x,.897,.791,.006,.368,flat=True)
        if i%7 not in (0,3):
            rail('obsidian',x,.927,.72,.032,.065,.217)
    for s in PAIR:
        rail('obsidian',s*.955,.879,.786,.09,.202,.404)
    rail('obsidian',0,.432,.56,.132,.635,.092)
    for i in (-1,0,1):
        rail(GOLD,i*.065,.123,.661,.048,.052,.277)


def washstand():
    for s in PAIR:
        for t in PAIR:
            pillar(s*.489,t*.26,.794,.055,WOOD)
    rail(DARK,0,.233,0,1.052,.069,.548)
    box("marble",0,.821,0,1.19,.095,.706,.03)
    rail(WOOD,0,1.021,-.312,1.149,.408,.067)
    turn("marble",-.115,.866,.006,[(0,.122),(.031,.146),(.057,.182),(.127,.233),
        (.184,.266),(.216,.266),(.224,.251),(.209,.237),(.123,.208),(.064,.135)],16)
    disk("water",-.115,1.004,.006,.209,.011,20)
    loop(GOLD,-.115,1.074,.006,.259,.012,16)
    bottle(.394,.866,-.075,.267,"copperPatina")
    for i in range(3):
        rail(WHITE,-.144,.332+i*.106,0,.565,.111,.423,.03)


# floor, wall, joinery, accent, built-in
ROOMS = {
    "shellShop": ("herringbone","plaster",DARK,GOLD,"shop"),
    "shellTavern": (DARK,"brick",WOOD,"copper","tap"),
    "shellResidence": ("herringbone","wallpaper",WOOD,"bronze","bed"),
    "shellOffice": ("marble","wallpaper",DARK,GOLD,"desk"),
    "shellWarehouse": ("stone","basalt",WOOD,METAL,"crate"),
    "shellShrine": ("checkerMarble","stone","marble","gold","altar"),
    "shellClinic": ("marble","plaster","cedarWood","copperPatina","ward"),
    "shellGuild": ("herringbone","brick",DARK,"bronze","guild"),
    "shellWorkshop": ("granite","brick",DARK,"iron","forge"),
    "shellPress": ("wood","stone",DARK,"iron","press"),
    "shellPost": ("wood","plaster",WOOD,"lacquer","post"),
    "shellBank": ("checkerMarble","granite",DARK,"gold","bank"),
}


def fittings(kind,x,z,m,metal):
    # Rear bays occupied, central aisle kept clear for the existing walk mesh.
    if kind in ("bed","ward"):
        rail(m,x,.199,z+.49,1.32,.398,2.011)
        rail(WHITE,x,.46,z+.49,1.319,.172,2.033,.03)
        rail(CLOTH if kind=="bed" else "parchment",x,.552,z+.772,1.377,.137,1.45,.03)
        rail(WHITE,x,.603,z-.214,1.053,.161,.412,.028)
        rail(m,x,.5,z-.514,1.41,1,.092)
        for s in PAIR:
            rod(metal,(x+.654*s,.061,z+1.469),(x+.654*s,.687,z+1.469),.039)
        x = -x
    if kind=="crate":
        for s in PAIR:
            for j in range(3):
                xx = x*s+(j%2-.5)*.937
                yy = .427+.851*(j//2)
                rail("wood",xx,yy,z,.924,.854,1.04)
                for t in PAIR:
                    rail(METAL,xx+t*.32,yy,z,.059,.87,1.057)
        return
    if kind=="altar":
        for xx in (x,-x):
            rail("stone",xx,.419,z,1.691,.838,1.079)
            rail(m,xx,.864,z,1.872,.144,1.199)
            rail(metal,xx,.782,z+.551,1.739,.086,.072)
            for s in PAIR:
                candle(xx+.479*s,.937,z)
            turn("crystal",xx,.937,z,[(0,.181),(.31,.266),(.796,.011)],6)
        return
    width = 1.598 if kind in ("ward","bed","desk") else 2.087
    yy = .789 if kind in ("bed","desk") else .957
    rail("wainscot",x,yy/2,z,width,yy,.815)
    rail(m,x,.088,z,width+.084,.176,.889)
    rail("marble" if kind in ("ward","bank") else m,x,yy,z,width+.156,.104,.97)
    for i in range(3):
        xx = x+(i-1)*width*.321
        applique(m,xx,yy*.549,z+.409,width*.289,yy*.596)
        applique(metal,xx,yy*.61,z+.414,.107,.08,True)
        rod(metal,(xx,yy*.611,z+.414),(xx,yy*.611,z+.471),.037,6)
    top = yy+.052
    if kind in ("ward","shop","tap","bed"):
        for i in range(3):
            bottle(x-.365+i*.235,top,z,.247+.061*i,["copperPatina","marble","copper"][i])
    if kind in ("desk","guild","bank","post","press"):
        for i in range(3):
            ob = rail("parchment",x+.285,top+.024+i*.045,z+.112,.537,.047,.379)
            c.rotate(ob,i*.106,pivot=(x+.285,top,z+.112))
    if kind=="bank":
        for i in range(-4,5):
            if i:
                rod(metal,(x+i*.223,top,z-.18),(x+i*.223,top+.94,z-.18),.021,6)
        rail(m,x,top+.94,z-.18,2.08,.082,.105)
    if kind in ("forge","press"):
        for s in PAIR:
            rail(metal,x+s*.566,top+.375,z,.109,.75,.133)
        rail(metal,x,top+.766,z,1.363,.156,.171)
        rod(metal,(x,top+.228,z),(x,top+.959,z),.056)
        rail(metal,x,top+.244,z,.788,.101,.493)
    if kind in ("ward","bed"):
        return
    if kind in ("tap","forge"):
        for i in PAIR:
            xx = -x+.433*i
            turn(WOOD,xx,0,z,[(0,.329),(.11,.354),(.521,.39),(.936,.354),(1.025,.329)])
            for h in (.145,.882):
                disk(METAL,xx,h,z,.367,.061)
    else:
        rail(m,-x,.817,z-.154,1.702,1.634,.492)
        for i in range(4):
            y = .231+i*.381
            applique("wainscot",-x,y,z+.095,1.58,.332)
            for j in range(3):
                applique(metal,-x+(j-1)*.493,y,z+.098,.204,.066)
        rail(metal,-x,1.623,z-.121,1.793,.062,.61)


def fanlight(x,y,z,width,metal):
    # Arched leadwork sits within the reveal, between the transom and head.
    n = 14
    verts = []
    for i in range(n+1):
        a = pi*i/n
        for k in (0,.032):
            verts.append((x+(width*.488-k)*cos(a),y+(.377-k)*sin(a),z))
    faces = [(i,i+2,i+3,i+1) for i in range(0,2*n,2)]
    c.mesh("fanlight",verts,faces,metal,double_sided=True)
    for i in (3,5,7,9,11):
        a = pi*i/n
        rod(metal,(x,y,z),(x+width*.479*cos(a),y+.358*sin(a),z),.012,5)
    applique(metal,x,y+.053,z+.016,.157,.164,True)


def room(name,dim):
    w,height,d = dim
    h = height-.112
    floor,wall,m,metal,kind = ROOMS[name]
    a,b = w/2,d/2
    # The floor penetrates the full wall footprint. Finished floor remains at 0.
    rail(floor,0,-.056,0,w,.112,d)
    # North wall, two real light wells and a central recessed door.
    span = w*.214
    cx = w*.266
    sill,head = 1.085,h-.472
    z = -b+.1
    rail(wall,0,(h+head)/2,z,w,h-head,.2)
    rail(wall,0,(head+2.235)/2,z,1.316,head-2.235,.2)
    rail(m,0,1.112,z-.053,1.321,2.224,.083)
    for s in PAIR:
        x = cx*s
        left,right = cx-span/2,cx+span/2
        for lo,hi in ((.654,left),(right,a)):
            rail(wall,s*(lo+hi)/2,head/2,z,hi-lo+.009,head,.2)
        rail(wall,x,sill/2,z,span+.008,sill,.2)
        # Window backs sit inside the reveal. No light plane floating in front.
        glass = "stainedGlass" if kind in ("altar","bank") else "daylight"
        rail(glass,x,(sill+head)/2,z-.069,span,head-sill,.022)
        rail(m,x,sill,z+.068,span+.329,.119,.331)
        for t in PAIR:
            rail(m,x+t*span/2,(head+sill)/2,z+.107,.107,head-sill,.143)
            rail(m,x+t*span*.166,(head+sill)/2,z+.037,.041,head-sill,.081,tenon=True)
        rail(m,x,head,z+.101,span+.27,.137,.198)
        fanlight(x,head-.41,z+.084,span,metal)
        rail(m,x,head-.41,z+.043,span,.054,.093,tenon=True)
        applique(metal,x,head+.041,z+.202,span+.217,.038)
        rail(m,s*.685,1.116,z+.077,.141,2.234,.202)
        applique(metal,s*.689,1.117,z+.179,.033,2.214)
        for y,dy in ((.547,.704),(1.569,.954)):
            applique("wainscot",s*.307,y,z-.009,.526,dy)
            applique(metal,s*.307,y,z-.006,.16,.248,True)
        rod(metal,(s*.108,.944,z-.017),(s*.108,.944,z+.113),.051,10)
        run = a-.65
        for y,hh,depth,mat in ((.45,.9,.059,"wainscot"),(.075,.15,.116,m),(.912,.074,.119,m)):
            rail(mat,s*(a-run/2),y,z+.117,run,hh,depth)
    rail(m,0,2.249,z+.088,1.675,.158,.236)
    rail(metal,0,2.354,z+.108,1.759,.062,.26)
    # Gilt lozenge and stepped overdoor. A plain central aisle stays clear.
    for s in PAIR:
        for j in range(3):
            applique(metal,s*(.236+j*.134),2.249,z+.209,.091,.086,True)
        applique(metal,s*.689,2.235,z+.213,.137,.192,True)
        for j in range(4):
            applique(metal,s*.307,1.218+j*.237,z-.004,.076,.085,True)
    applique(metal,0,2.257,z+.214,.271,.227,True)
    applique("copperPatina" if kind!="ward" else "marble",0,2.257,z+.216,.14,.138,True)
    if kind not in ("crate","forge","press"):
        border(m,0,.003,0,w-.851,d-.851,.111)
        border(metal,0,.004,0,w-1.11,d-1.11,.026)
        for s in PAIR:
            for t in PAIR:
                applique(metal,s*(a-.562),.005,t*(b-.562),.208,.208,True,True)
    # West return, pilasters and running cornice.
    rail(wall,-a+.1,h/2,.095,.2,h,d-.19)
    for y,hh,depth,mat in ((.45,.9,.059,"wainscot"),(.075,.15,.116,m),(.912,.074,.119,m)):
        rail(mat,-a+.217,y,0,depth,hh,d-.27)
    for y,hh,depth,mat in ((h-.109,.203,.286,m),(h-.228,.047,.288,metal),(h-.041,.082,.368,m)):
        rail(mat,0,y,-b+depth/2,w,hh,depth)
        rail(mat,-a+depth/2,y,.141,depth,hh,d-.282)
    for i in range(4):
        zz = (i/3-.5)*(d-.693)
        rail(m,-a+.238,(h-.218)/2,zz,.163,h-.218,.175)
        stripe = applique(metal,-a+.321,1.805,zz,.047,1.638)
        c.rotate(stripe,pi/2,pivot=(-a+.321,0,zz))
    # Camera-facing east and south cuts: 0.20 solid cores, 0.60 finished caps.
    for y,hh,thick,mat in ((.265,.53,.2,wall),(.565,.07,.215,'mortar'),(.075,.15,.227,m)):
        rail(mat,a-.1,y,-.003,thick,hh,d-.39)
        for s in PAIR:
            rail(mat,s*(a+.794)/2,y,b-.1,a-.794,hh,thick)
    fittings(kind,-cx,-b+.913,m,metal)


# Multi-room kit. Walls are reversible, with the inner edge of each jamb at
# the exact clear span. Inscribed panels and rails fit within the collision band.
STYLES = {
    'stone': ('stone','marble','bronze'),
    'timber': ('plaster',DARK,WOOD),
    'gothic': ('basalt','granite',GOLD),
    'shoji': ('shoji',WOOD,'lacquer')
}


def partition(style):
    body,trim,accent = STYLES[style]
    box(body,0,1.35,0,2.4,2.62,.16,0)
    for y,h,d,m in ((.085,.17,.24,trim),(.45,.59,.18,trim),(.75,.055,.22,accent),
                    (.83,.083,.24,trim),(2.52,.052,.21,accent),(2.62,.16,.24,trim)):
        rail(m,0,y,0,2.4,h,d,.014)
    for side in PAIR:
        rail(trim,side*1.156,1.33,0,.088,2.52,.225)
        for i in range(3):
            x = (i-1)*.735
            box(body,x,.45,.093*side,.648,.415,.012,0)
            box(accent,x,.45,.104*side,.534,.036,.019,0)
    if style=='shoji':
        for i in range(-4,5):
            rail(trim,.232*i,1.67,0,.026,1.64,.192)
        for i in range(1,5):
            box(trim,0,.87+i*.324,0,2.32,.024,.2,0)
    elif style=='timber':
        for s in PAIR:
            c.trim("kneebraces",[(s*.48,2.49,0),(s*1.125,1.68,0)],.12,.195,trim)
        rail(trim,0,1.675,0,.146,1.67,.215)
    elif style=='gothic':
        for x in (-.54,.54):
            c.trim("lancet",[(x+a,b,0) for a,b in (
                (-.44,.85),(-.44,1.86),(-.36,2.14),(0,2.46),(.36,2.14),(.44,1.86),(.44,.85))],
                .066,.195,trim)
            for s in PAIR:
                c.rotate(box(accent,x,1.83,s*.091,.17,.17,.022,0),pi/4,(0,0,1),(x,1.83,0))
    else:
        for s in PAIR:
            for i in range(3):
                box(trim,s*(.571+i*.026),1.67,0,.035,1.65-i*.09,.21-i*.018,0)
        for y in (1.03,2.31):
            box(accent,0,y,0,1.12,.029,.199,0)


def portal(style,kind='arch'):
    body,trim,accent = STYLES[style]
    a = 1.6 if kind=='arch' else 1.1
    for s in PAIR:
        # Column bases and turned capitals stand outside the clear width.
        for y,w,h,depth,m in ((1.22,.176,2.44,.29,trim),(.14,.24,.28,.35,trim),
                              (.309,.216,.067,.325,accent),(2.082,.218,.11,.34,accent),
                              (2.187,.259,.113,.365,trim)):
            rail(m,s*(a+w/2),y,0,w,h,depth,.02)
        rail(accent,s*(a+.081),1.17,0,.046,1.7,.31)
    rail(trim,0,2.626,0,2*a+.46,.148,.3)
    rail(accent,0,2.535,0,2*a+.39,.038,.329)
    if kind=='arch' and style in ('stone','gothic'):
        # Segmented spandrel closes the entire lintel above the spring line.
        arc = []
        for i in range(-12,13):
            t = i/12
            lift = (1-abs(t))**.63 if style=='gothic' else sqrt(1-t*t)
            arc.append((1.68*t,2.103+.384*lift,0))
        for i,(u,v) in enumerate(zip(arc,arc[1:])):
            corners = [(u[0],u[1]),(v[0],v[1]),(v[0],2.58),(u[0],2.58)]
            c.mesh("voussoir",[(x,y,z) for z in (-.11,.11) for x,y in corners],
                   [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],
                   body if i%3 else trim)
        c.trim('archivolt',arc,.106,.28,trim)
        c.trim('beading',[(x,y+.034,z) for x,y,z in arc],.023,.304,accent)
        rail(accent,0,2.531,0,.158,.316,.343)
        for s in PAIR:
            c.rotate(box('copperPatina',0,2.513,s*.174,.098,.098,.023,0),pi/4,(0,0,1),(0,2.513,0))
    else:
        box(body,0,2.385,0,2*a,.304,.16,0)
        rail(trim,0,2.211,0,2*a+.36,.127,.278)
        for i in range(-4,5):
            rail(accent,i*a/4.8,2.389,0,.042,.258,.21)
        for s in PAIR:
            if kind=='screen':
                # Paired sliding screens, parked against the wall on both faces.
                for face in PAIR:
                    z = face*.162
                    x = s*(a+.42)
                    box('shoji',x,1.097,z,.526,2.163,.029,0)
                    for j in range(4):
                        rail(trim,x+(j-1.5)*.178,1.09,z,.03,2.18,.069)
                    for j in range(7):
                        box(trim,x,.341+j*.3,z,.534,.033,.063,0)
                    rail(accent,x,.165,z,.558,.32,.075)
                    rail(METAL,x-s*.192,.98,z,.041,.183,.09)
            else:
                c.trim("bracket",[(s*(a-.39),2.19,0),(s*(a+.045),1.979,0)],.085,.231,accent)


def colonnette():
    turn('marble',0,0,0,[(0,.195),(.133,.195),(.203,.146),(.254,.17),(.32,.126),
         (1.88,.103),(2.214,.127),(2.31,.174),(2.37,.145),(2.53,.204)],12)
    for i in range(8):
        a = i*pi/4
        rod('stone',(.119*cos(a),.31,.119*sin(a)),(.106*cos(a),2.26,.106*sin(a)),.024,6)
    for y,r in ((.242,.174),(.39,.136),(2.2,.135),(2.385,.162)):
        disk(GOLD,0,y,0,r,.048)
    box('stone',0,2.607,0,.44,.186,.44,.026)


def carved_screen():
    for i in (-1,0,1):
        start = set(bpy.context.scene.objects)
        x = i*.684
        rail('lacquer',x,1.03,0,.674,1.86,.062)
        rail('copperPatina',x,1.079,0,.55,1.535,.076)
        for s in PAIR:
            rail(DARK,x+s*.294,.964,0,.065,1.928,.093)
            rail(GOLD,x+s*.267,1.11,0,.014,1.52,.094)
        for y in (.188,1.927):
            rail(GOLD,x,y,0,.65,.036,.092)
        loop(GOLD,x,1.343,.05,.208,.018,16,True)
        for j in range(7):
            a = tau*j/7
            applique('parchment',x+.112*cos(a),1.343+.112*sin(a),.045,.081,.116,True)
        for j in range(3):
            c.trim("spray",[(x-.23,.356+.13*j,.045),(x,.616+.13*j,.045),
                   (x+.212,.446+.13*j,.045)],.031,.02,'bronze')
        if i:
            c.rotate(set(bpy.context.scene.objects)-start,-i*.48,pivot=(i*.342,0,0))


def tread(kind):
    body,nose,inlay = {
        'wing': (WOOD,DARK,GOLD), 'return': ('marble','stone','carpet'),
        'elbow': (DARK,WOOD,'copperPatina'), 'cellar': ('granite','basalt',METAL)
    }[kind]
    box(body,0,.071,0,1.8,.142,.30,0)
    rail(nose,0,.135,.111,1.8,.026,.078,.007)
    box(inlay,0,.144,-.038,1.178,.012,.224,0)
    for side in PAIR:
        box(GOLD if kind!='cellar' else 'iron',side*.624,.143,-.038,.029,.01,.224,0)
        rail(nose,side*.86,.074,0,.08,.148,.3)
    if kind=='return':
        box(inlay,0,.068,.148,1.178,.136,.004,0)


def stair_landing():
    box(DARK,0,.059,0,1.8,.118,1.8,0)
    for i in range(9):
        rail('herringbone',(i-4)*.2,.132,0,.199,.028,1.8,.005)
    border(GOLD,0,.148,0,1.703,1.703,.021)
    for i,m in enumerate(('carpet',GOLD,'carpet')):
        applique(m,0,.149+.0004*i,0,1.281-.127*i,1.281-.127*i,True,True)


def balustrade(incline=False,well=False):
    # Ascend in local +X with grade 1/2. Along X the abutting rails meet flush.
    span = 1.5 if incline else 2
    rise = span/2 if incline else 0
    base,metal = (METAL,'copper') if well else (DARK,GOLD)
    for y,thick,depth,m in ((.116,.062,.073,base),(.828,.094,.102,base),(.889,.032,.098,metal)):
        # Sheared profile preserves vertical end cuts at each joint.
        verts = [(s*span/2,y+t*thick/2+(s+1)*rise/2,z) for z in (-depth/2,depth/2)
                 for s,t in ((-1,-1),(1,-1),(1,1),(-1,1))]
        c.mesh('handrail',verts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)
    for i in range(7):
        x = (span-.112)*(i/6-.5)
        y = rise*(x/span+.5)
        if i in (0,6):
            rail(base,x,.455+y,0,.107,.91,.114)
            rail(metal,x,y+.74,0,.111,.065,.124)
            turn(metal,x,.896+y,0,[(0,.052),(.064,.034),(.1,.011)],8)
        elif well:
            rod(base,(x,y+.12,0),(x,.825+y,0),.022)
            loop(metal,x,.5+y,0,.108,.012,12,True)
        else:
            turn(base,x,y+.132,0,[(0,.049),(.106,.028),(.27,.057),(.38,.031),(.63,.044),(.694,.034)],6)
            disk(metal,x,y+.42,0,.059,.031,6)


def runner():
    rail('carpet',0,.01,0,1.62,.02,3.6,.005)
    for s in PAIR:
        for x,w,m in ((.728,.088,'parchment'),(.611,.029,GOLD),(.78,.023,DARK)):
            applique(m,x*s,.021,0,w,3.6,flat=True)
        for i in range(20):
            applique('copperPatina',s*.73,.022,(i-9.5)*.18,.062,.116,True,True)
    for i in range(3):
        z = (i-1)*1.2
        for j,m in enumerate(('parchment','carpet',GOLD,'carpet')):
            b = 1.064-.114*j
            applique(m,0,.021+j*.001,z,b,b,True,True)
        for dx,dz in ((0,1),(0,-1),(1,0),(-1,0)):
            applique('parchment',dx*.137,.026,z+dz*.137,.167,.23,True,True)


def marchand():
    """A hanging display, set above the dado in the wall reveal."""
    rail('wainscot',0,.752,-.101,2.4,1.506,.051)
    for s in PAIR:
        rail(DARK,1.139*s,.753,0,.112,1.506,.257)
        rail(GOLD,1.139*s,.759,.132,.034,1.411,.017)
    for y in (.048,.517,.984,1.46):
        rail(WOOD,0,y,0,2.421,.088,.279,.016)
        rail(GOLD,0,y+.009,.136,2.412,.013,.019)
    for i in range(8):
        bottle(-.906+i*.26,.092,.014,.31+.043*sin(i*4),('bronze','marble','copperPatina')[i%3],6)
    for i in range(3):
        rail('parchment',-.639,.615+i*.107,.028,.63-i*.053,.098,.247,.026)
    books(-.124,.563,.025,7,.168,24)
    for i in range(6):
        x = (i-2.5)*.348
        turn('copperPatina' if i%2 else 'marble',x,1.028,.022,
             [(0,.073),(.14,.11),(.221,.104),(.266,.066),(.297,.091)],8)
        disk('bronze',x,1.342,.022,.09,.035,8)


def pennant():
    # Two nested satin tongues with an eight-pointed metallic sun.
    rod(GOLD,(-.55,1.964,0),(.55,1.964,0),.039)
    for s in PAIR:
        turn(GOLD,s*.514,1.896,0,[(0,.015),(.069,.061),(.128,.016)],8)
    for i,m in enumerate((GOLD,'carpet')):
        w,z = .441-.037*i,.013*i
        c.mesh('swallowtail',[(-w,1.955,z),(-w,.036*i+.255,z),(0,.036*i,z),
               (w,.036*i+.255,z),(w,1.955,z)],[(0,1,2,3,4)],m,double_sided=True)
    for s in PAIR:
        rail('bronze',s*.374,1.128,.022,.022,1.615,.026)
        for j in range(6):
            applique('parchment',s*.301,.49+j*.226,.035,.051,.088,True)
    loop(GOLD,0,1.273,.038,.241,.019,20,True)
    for i in range(8):
        a = tau*i/8
        tip = applique(GOLD,0,1.413,.04,.102,.352,True)
        c.rotate(tip,a,(0,0,1),(0,1.273,0))
    applique('parchment',0,1.274,.048,.179,.179,True)
    for y in (.526,.606,1.764):
        rail(GOLD,0,y,.024,.648,.024,.017)

def hall_light(hanging):
    if not hanging:
        rail('bronze',0,.421,-.213,.165,.842,.084)
        c.trim('hook',[(0,.382,0),(0,.672,0),(.108,.783,0)],.047,.042,GOLD)
        rod('bronze',(0,.763,-.221),(0,.763,.039),.042)
        rod(GOLD,(0,.773,.039),(0,.612,.039),.028)
    else:
        disk('bronze',0,1.2,0,.184,.086)
        for i in range(5):
            loop(GOLD,0,.663+i*.114,0,.072,.015,10,i%2==0)
    r = .312 if hanging else .179
    disk('light',0,.324,0,r*.938,.36,8)
    for i in range(8):
        x,z = cos(i*pi/4)*r,sin(i*pi/4)*r
        rod('bronze',(x,.127,z),(x,.504,z),.017,6)
    for y in (.119,.503):
        disk(GOLD,0,y,0,r*1.13,.058,8)
    turn('bronze',0,.528,0,[(0,1.12*r),(.059,r*.76),(.094,r*.28)],8)
    turn(GOLD,0,0,0,[(0,.016),(.06,.071),(.111,r*.68)],8)
    if hanging:
        for i in range(6):
            x,z = cos(i*pi/3),sin(i*pi/3)
            rod('bronze',(.351*x,.509,.351*z),(.61*x,.31,.61*z),.025)
            rod(GOLD,(.136*x,1.166,.136*z),(.61*x,.31,.61*z),.013,5)
            candle(.61*x,.31,.61*z,.142)


def panel_base(w,d,h,mat=DARK):
    rail(mat,0,h/2,0,w-.139,h,d-.119)
    rail(WOOD,0,.092,0,w-.035,.184,d-.026)
    rail(mat,0,h-.055,0,w,.11,d,.022)
    rail(GOLD,0,h-.128,0,w-.061,.031,d-.052)
    for x in (-w/3,0,w/3):
        rail(WOOD,x,h*.54,d/2-.054,w*.264,h-.428,.061)
        rail('wainscot',x,h*.54,d/2-.02,w*.217,h-.478,.024)
        applique(GOLD,x,h*.54,d/2,.1,.151,True)


def counter(clinic=False):
    panel_base(2.3,1,.956,'copperPatina' if clinic else DARK)
    rail('marble' if clinic else 'herringbone',0,.975,0,2.288,.058,.99)
    if clinic:
        rail('bronze',-.601,1.032,.006,.846,.063,.648)
        for i in range(3):
            bottle(-.858+i*.251,1.061,-.08,.433-.069*i,('glass','copperPatina','marble')[i])
        turn('marble',.493,1.002,.137,[(0,.11),(.13,.174),(.16,.181),(.16,.143),(.036,.095)],12)
        rod(WOOD,(.463,1.118,.109),(.709,1.323,.148),.044)
        for i in range(2):
            rail(WHITE,.126+.062*i,1.061+i*.122,-.257,.576,.12,.279,.037)
    else:
        for s in PAIR:
            c.rotate(rail('parchment',s*.15,1.044,.081,.293,.063,.435),s*.113,(0,0,1),(0,1.044,0))
        disk('bronze',-.443,1.075,.034,.078,.14)
        rod('paper',(-.443,1.089,.034),(-.566,1.449,.091),.021)
        turn(GOLD,.82,1.009,.145,[(0,.165),(.048,.174),(.076,.137),(.141,.116),(.189,.044),(.239,.032)],12)
        books(-.32,1.004,-.31,5,.149,17)


def apothecary(library=False):
    panel_base(2.21,.765,.749)
    rail(DARK,0,1.509,-.299,2.036,1.544,.094)
    for s in PAIR:
        rail(WOOD,s*1.008,1.51,-.051,.102,1.557,.666)
        rail(GOLD,s*1.008,1.51,.293,.046,1.536,.03)
    for y in (1.132,1.504,1.882,2.262):
        rail(WOOD,0,y,-.034,2.056,.042,.611)
    rail(DARK,0,2.334,0,2.213,.106,.77)
    rail(GOLD,0,2.271,0,2.136,.042,.685)
    for j in range(4):
        y = .756+j*.376
        if library:
            books(-.837,y,.065,10,.177,51*j+3)
        elif j==3:
            for i in range(7):
                bottle((i-3)*.269,y,.033,.307+.037*sin(i),('copperPatina','obsidian','marble')[i%3],6)
        else:
            for i in range(5):
                x = .381*(i-2)
                rail('cedarWood' if (i+j)%2 else 'wainscot',x,y+.176,.018,.37,.331,.524)
                applique('parchment',x,y+.234,.284,.214,.071)
                rod(GOLD,(x,y+.111,.267),(x,y+.111,.328),.041,6)


def refectory():
    rail(WOOD,0,.767,0,3.241,.131,1.04,.024)
    for s in PAIR:
        for t in PAIR:
            pillar(s*1.347,t*.355,.745,.103)
        rail(DARK,0,.648,s*.408,2.778,.131,.093)
    rail('carpet',0,.841,0,3.238,.017,.381)
    for x in (-1.03,0,1.03):
        for s in PAIR:
            turn('marble',x,.835,s*.324,[(0,.091),(.046,.165),(.058,.152),(.015,.089)],10)
            turn('bronze',x+.269,.841,s*.235,[(0,.063),(.062,.019),(.113,.065),(.169,.073)],8)
    for s in PAIR:
        candle(s*.484,.85,0,.24)
    bottle(.085,.85,0,.41)


def daybed():
    for s in PAIR:
        rail(WOOD,0,.281,s*.391,2.2,.243,.106)
        rail(GOLD,0,.292,s*.449,2.103,.028,.017)
        for t in PAIR:
            pillar(s*1.04,t*.429,.714,.083)
        rail(DARK,s*1.04,.617,0,.105,.167,.844)
    rail('velvet',0,.477,0,2.022,.243,.906,.051)
    rail('carpet',-.109,.608,0,1.334,.058,.958,.037)
    rail('parchment',.737,.658,0,.367,.179,.636,.037)
    for i in range(3):
        rail(GOLD,-.674+i*.052,.648,0,.028,.018,.942)


def cedar_bath():
    for i in range(13):
        for s in PAIR:
            rail(WOOD,(i-6)*.161,.33,s*.51,.157,.66,.091)
    for s in PAIR:
        rail(WOOD,s*1,.33,0,.101,.66,1.044)
        for y in (.112,.531):
            rail('bronze',0,y,s*.56,2.168,.058,.042)
            rail('bronze',s*1.068,y,0,.039,.058,1.132)
        rail('bamboo',0,.68,s*.51,2.201,.072,.147)
        rail('bamboo',s*1.012,.68,0,.171,.072,.88)
    box('water',0,.548,0,1.964,.072,.96,0)
    for i in range(3):
        rail(WHITE,-.655,.757+.079*i,.467,.415,.086,.235,.022)
    turn(WOOD,.796,.716,-.369,[(0,.143),(.214,.166),(.222,.141),(.019,.129)],12)
    loop('copper',.796,.869,-.369,.159,.014,12)


def sanctum(stove=False):
    if stove:
        rail('basalt',0,.097,0,2.1,.194,1.026)
        rail('cinder',0,.8,-.341,1.853,1.326,.27)
        for s in PAIR:
            for j in range(4):
                rail('brick',s*.819,.339+j*.292,0,.398,.278,.912)
        rail(METAL,0,1.409,0,2.101,.184,.987)
        rail('copper',0,1.525,0,1.984,.061,.914)
        c.arch('firebox',(0,.834,.416),1.362,.466,.119,.125,'bronze')
        for i in range(7):
            turn('light',.145*(i-3),.194,.201,[(0,.106),(.193,.074),(.341+.156*sin(i*7),.004)],6)
            rod(METAL,(.178*(i-3),.161,.424),(.178*(i-3),.471,.424),.021,6)
        rail(METAL,0,.421,.42,1.423,.043,.039)
        turn('copper',.47,1.556,.01,[(0,.141),(.196,.258),(.283,.21),(.309,.237)],12)
        loop('bronze',.47,1.822,.01,.219,.021,16,True)
    else:
        panel_base(2.26,.936,.917,'marble')
        for s in PAIR:
            for i in range(3):
                candle(s*(.661+.176*i),.916,.139-.081*i,.17+.122*i)
        turn(GOLD,0,.917,0,[(0,.379),(.079,.381),(.201,.099),(.287,.18)],12)
        for r,m in ((.413,'bronze'),(.366,GOLD)):
            loop(m,0,1.596,0,r,.027,24,True)
        for i in range(12):
            a = i*pi/6
            rod(GOLD,(.42*cos(a),1.596+.42*sin(a),0),(.538*cos(a),1.596+.538*sin(a),0),.017,5)
        turn('crystal',0,1.194,0,[(0,.017),(.419,.182),(.728,.009)],8)


MODULES = {
    **{f'wall.{s}':lambda s=s:partition(s) for s in STYLES},
    **{f'arch.{s}':lambda s=s:portal(s) for s in STYLES},
    'door':lambda:portal('timber','door'), 'screen':lambda:portal('shoji','screen'),
    'colonnette':colonnette, 'carvedScreen':carved_screen,
    **{f'stair.{s}':lambda s=s:tread(s) for s in ('wing','return','elbow','cellar')},
    'landing':stair_landing,'handrail':lambda:balustrade(True),'galleryRail':balustrade,
    'wellGuard':lambda:balustrade(well=True),'runner':runner,
    'hallPendant':lambda:hall_light(True),'sconce':lambda:hall_light(False),
    'reception':counter,'consultation':lambda:counter(True),'refectory':refectory,
    'apothecary':apothecary,'archive':lambda:apothecary(True),'daybed':daybed,
    'cedarBath':cedar_bath,'altar':sanctum,'hearth':lambda:sanctum(True),
    'displayShelf':marchand,'pennant':pennant
}



EXTRAS = {
    'wardBed':lambda:bed(True), 'shadeLamp':shade_lamp, 'trolley':trolley,
    'curtain.1_2':lambda:curtain(1.2), 'curtain.2_4':lambda:curtain(2.4),
    **{f'rug.{i}':lambda i=i:rug(i) for i in range(1,4)},
    'mezzanine':mezzanine, 'baluster':baluster, 'shelfClutter':clutter,
    'wallLamp':wall_lamp, 'candelabra':candelabra, 'washstand':washstand,
    'medicineCabinet':lambda:case("medicineCabinet"),
    'tatami':tatami, 'shoji':shoji, 'kotatsu':kotatsu,
}
BUILD = {
    'chandelier':chandelier,'fireplace':fireplace,'casinoTable':casino,'roulette':roulette,
    'lecture':lecture,'anatomy':anatomy,'cabinet':lambda:case("cabinet"),'bath':bath,
    'bookcase':lambda:case("bookcase"),'piano':piano,'chair':chair,'table':table,
    'bed':bed,'furniture':furniture,
}


def lamp(point,color,reach,intensity,pool,kind='lamp'):
    return [dict(point=point,color=color,distance=reach,intensity=intensity,pool=pool,kind=kind)]


LIGHTS = {
    'sconce':lamp([0,.326,.099],"#ffb75c",5.9,.56,1.8,'room'),
    'hallPendant':lamp([0,.307,0],"#ffd99a",8.4,.79,3.3,'room'),
    'altar':lamp([0,1.387,.327],"#ffe4a1",4.8,.49,1.46,'room'),
    'hearth':lamp([0,.683,.535],"#ff7d3f",5.5,1.17,2.2,'fire'),
    'chandelier':lamp([0,-1.12,0],"#ffd093",8,1.16,3.15),
    'fireplace':lamp([0,.623,.567],"#ff863d",5.3,1.12,2.2,'fire'),
    'shadeLamp':lamp([0,1.462,0],"#ffcf8a",4.15,.66,1.54),
    'wallLamp':lamp([0,.493,.268],"#ffd293",3.95,.61,1.32),
    'candelabra':lamp([0,.814,0],"#ffb569",2.98,.43,.92)
}
for key,drop in (('sconce',1.49),('hallPendant',1.94),('altar',1.31),('hearth',1.06)):
    LIGHTS[key][0]['drop'] = drop


def dimensions():
    src = (ROOT / 'city-kit-base.js').read_text(encoding='utf8')
    table = src.split("cityPartDimensions=Object.freeze({",1)[1].split("});",1)[0]
    return {k:list(map(float,re.search(r'\b'+k+r'\s*:\s*\[([^\]]+)\]',table)[1].split(',')))
            for k in PARTS+list(ROOMS)}


def budget(key):
    if key in ROOMS:
        return 4000
    if key in LIGHTS:
        return 2000
    if key in ('baluster','shelfClutter','tatami','shoji') or key.startswith('rug.'):
        return 1500
    return 3000


def clear_width(key):
    if key.startswith('arch.'):
        return 3.2
    if key in ('door','screen'):
        return 2.2
    return None


def inspect_glb(blob,info,key):
    magic,version,length,span,tag = struct.unpack_from('<4sIII4s',blob)
    assert (magic,version,length,tag)==(b'glTF',2,len(blob),b'JSON')
    doc = json.loads(blob[20:20+span])
    assert len(doc["meshes"])==1 and 'images' not in doc
    assert [m["name"] for m in doc["materials"]]==info['materials']
    count = 0
    shades = set()
    for p in doc["meshes"][0]["primitives"]:
        if "mortar" == doc["materials"][p["material"]]["name"]:
            pos = doc["accessors"][p["attributes"]["POSITION"]]
            assert abs(pos["max"][1]-.6)<1e-5
        attrs = p["attributes"]
        assert set(attrs)=={'POSITION','NORMAL','TEXCOORD_0','COLOR_0'}
        for attr,fmt in (('POSITION','<3f'),('NORMAL','<3f'),('TEXCOORD_0','<2f')):
            stream = doc['bufferViews'][doc['accessors'][attrs[attr]]['bufferView']]
            offset = span+28+stream['byteOffset']
            for v in struct.iter_unpack(fmt,blob[offset:offset+stream['byteLength']]):
                assert all(map(isfinite,v)), (key,attr)
                if attr=='NORMAL':
                    assert abs(sum(t*t for t in v)-1)<.001
                elif attr=='POSITION' and clear_width(key) and v[1]<1.87:
                    assert abs(v[0])+.00001>=clear_width(key)/2, (key,'jamb',v)
        ac = doc["accessors"][attrs["COLOR_0"]]
        assert ac["componentType"]==5121 and ac["normalized"]
        bv = doc['bufferViews'][ac["bufferView"]]
        start = span+28+bv["byteOffset"]
        for r,g,b,a in struct.iter_unpack('4B',blob[start:start+bv["byteLength"]]):
            assert a==255 and r==g==b
            shades.add(r)
        count += doc["accessors"][p['indices']]["count"]
    assert count==3*info['triangles'] and len(shades)>1


def build():
    dims = dimensions()
    assert len(ROOMS)==12 and set(PARTS)==set(BUILD) and len(EXTRAS)==18
    assets = {}
    manifest = dict(version=1,kit='interior',up='+Y',front='+Z',unit='m',assets=assets)
    total = 0
    errors = []
    legacy = list(BUILD)+list(EXTRAS)+list(ROOMS)
    additions = 0
    only_modules = '--modules' in sys.argv
    if only_modules:
        old = json.loads((OUT/'manifest.json').read_text(encoding='utf8'))['assets']
        for key in legacy:
            ident = 'interior.'+key+('.t2' if key in dims else '')
            assets[ident] = old[ident]
            total += (OUT/old[ident]['file']).stat().st_size
    for key in ([] if only_modules else legacy)+list(MODULES):
        c.reset(42)
        if key in ROOMS:
            room(key,dims[key])
        else:
            (BUILD.get(key) or EXTRAS.get(key) or MODULES[key])()
        for ob in bpy.context.scene.objects:
            if ob.modifiers:
                mod = ob.modifiers.new("Planar highlights",'WEIGHTED_NORMAL')
                mod.keep_sharp = True
        suffix = key+'.t2' if key in dims else key
        path = OUT / (suffix+'.glb')
        ident = 'interior.'+suffix
        info = c.export_glb(path,name=ident,ground=key not in ROOMS and key not in ('mezzanine','chandelier'),
                            max_bytes=300000,max_triangles=budget(key))
        blob = path.read_bytes()
        inspect_glb(blob,info,key)
        total += len(blob)
        if key in MODULES:
            additions += len(blob)
        low,high = info["bounds"]
        size = [round(v-u,5) for u,v in zip(low,high)]
        nominal = dims.get(key,size)
        if key.startswith('stair.'):
            assert size==[1.8,.15,.3], (key,size)
        if key.startswith('wall.'):
            assert size==[2.4,2.7,.24], (key,size)
        print(f"{key:23s} {info['triangles']:4d} {len(blob):6d} {size}",flush=True)
        if any(abs(s-t)>.05*t for s,t in zip(size,nominal)):
            errors.append((key,'size',size,nominal))
        if info["triangles"]>budget(key):
            errors.append((key,'triangles',info["triangles"],budget(key)))
        if key in ROOMS:
            assert abs(low[1]+.112)<.0001 and {"mortar","wainscot"}<=set(info["materials"])
        if key in ('chandelier','mezzanine'):
            assert abs(high[1])<.0001
        elif key not in ROOMS:
            assert abs(low[1])<.0001
        assets[ident] = dict(file=path.name,part=key if key in dims else None,tier=2,variant=None,
            dimensions=nominal,anchor="top-center" if key in ("chandelier","mezzanine") else "ground-center",
            materials=info['materials'],triangles=dict(lod0=info['triangles']),lights=LIGHTS.get(key,[]),
            pivots=[],collider="none",sha256=hashlib.sha256(blob).hexdigest())
        if key in MODULES:
            # Allow a local footprint fit even for asymmetric props.
            assets[ident]['centerXZ'] = [round((low[i]+high[i])/2,6) for i in (0,2)]
            if clear_width(key):
                assets[ident]['clearWidth'] = clear_width(key)
    payload = (json.dumps(manifest,indent=2)+'\n').encode('utf8')
    total += len(payload)
    print('Interior bytes including manifest:',total,flush=True)
    assert not errors,errors
    assert {k.split('.')[1] for k,v in assets.items() if v["lights"]} == set(LIGHTS)
    assert len({k.split('.')[0] for k in EXTRAS})==15
    for spec in assets.values():
        assert hashlib.sha256((OUT/spec["file"]).read_bytes()).hexdigest()==spec['sha256']
    assert total-additions <= 4500000 and len(assets)==44+len(MODULES)
    assert additions <= 2000000, additions
    pending = OUT / "manifest.json.tmp"
    pending.write_bytes(payload)
    pending.replace(OUT / "manifest.json")
    print(f"PASS 26 parts + 18 variants + {len(MODULES)} modules ({additions} bytes)",flush=True)


if __name__ == '__main__':
    build()

