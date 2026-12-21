"""Blender -b -P tools/blender/kit_street_props.py
Street kit in scene metres, Y up. Pivots select primitives by material name.
"""
from pathlib import Path
import hashlib
import json
import math
from math import pi, sin, cos, tau, sqrt
import re
import struct
import sys
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as c
import bpy
from mathutils import Vector

SCENE = Path(__file__).resolve().parents[2] / 'web/world/scene-assets'
OUT = SCENE / 'models/street'
PARTS = 'gasLamp boiler pipes lantern tram cableCar winch signboard crates barrelStack marketStall'.split()
CITIES = 'blackwell yoimi alden ashport kalmor mornhall sylvane velk'.split()
SIDES = (-1, 1)
X, Y, Z = (1,0,0), (0,1,0), (0,0,1)
lights, pivots = [], []


def lamp(point, kind='lamp', color='#ffd489', distance=9, intensity=1, pool=3.5):
    lights.append(dict(point=[round(f,5) for f in point], kind=kind, color=color,
                       distance=distance, intensity=intensity, pool=pool))


def pivot(name, point, axis, *materials):
    pivots.append(dict(name=name, point=point, axis=axis, materials=list(materials)))


def block(mat, pos, size, bevel=.015):
    return c.box(mat, pos, size, mat, bevel)


def plank(mat, pos, size, bevel=.013):
    """Two-segment bevels along the long edges of extruded stock."""
    k = size.index(max(size))
    a,b = (k+1)%3,(k+2)%3
    pts = []
    for s in SIDES:
        for j in range(4):
            for t in range(3):
                angle = j*pi/2+t*pi/4
                point = list(pos)
                point[k] += s*size[k]/2
                for i,f in ((a,cos),(b,sin)):
                    point[i] += math.copysign(size[i]/2-bevel,f(j*pi/2+pi/4))+bevel*f(angle)
                pts.append(point)
    faces = [tuple(reversed(range(12))),tuple(range(12,24))]
    for j in range(12):
        n = (j+1)%12
        faces.append((j,n,n+12,j+12))
    return c.mesh(mat,pts,faces,mat)


def turn(mat, pos, profile, n=12, *, smooth=False):
    return c.lathe(mat, pos, profile, mat, n, smooth=smooth)


def rod(mat, a, b, r, n=6):
    return c.beam(mat, a, b, r, mat, n)


def mould(mat, path, w, d):
    return c.trim(mat, path, w, d, mat)


def disk(mat, pos, radius, height, n=12, axis=Y, bevel=0):
    # Two segments per end, without beveling every flute of the shaft.
    h, r, b = height/2, radius, bevel
    if b:
        assert .01 <= b <= .03 and b < min(r,h)
        a = b*(1-sqrt(.5))
        profile = [(-h,r-b),(-h+a,r-a),(-h+b,r),(h-b,r),(h-a,r-a),(h,r-b)]
    else:
        profile = [(-h,r),(h,r)]
    obj = turn(mat,pos,profile,n)
    if axis != Y:
        obj.rotation_mode = 'QUATERNION'
        obj.rotation_quaternion = c.to_blender(Y).rotation_difference(c.to_blender(axis))
    return obj


def hoop(mat, pos, radius, wire, n=16, axis=Z, sides=5):
    verts, faces = [], []
    for i in range(n):
        u = i*tau/n
        for j in range(sides):
            v = j*tau/sides
            r = radius + wire*cos(v)
            verts.append(Vector(pos)+Vector((r*cos(u),r*sin(u),wire*sin(v))))
            a, b = i*sides, ((i+1)%n)*sides
            k = (j+1)%sides
            faces.append((a+j,b+j,b+k,a+k))
    obj = c.mesh(mat,verts,faces,mat,smooth=True)
    if axis != Z:
        c.rotate(obj,pi/2,X if axis == Y else Y,pos)
    return obj


def panel(mat, pts):
    return c.mesh(mat,pts,[tuple(range(len(pts)))],mat,double_sided=True)


def square(mat, pos, profile):
    return c.rotate(turn(mat,pos,[(h,s*sqrt(2)) for h,s in profile],4),pi/4,Y,pos)


def lamp_box(y, z, iron):
    # Four individual panes and flared corner stiles. No glow shell.
    p = (0,y,z)
    square(iron,p,[(-.336,.094),(-.28,.19),(-.26,.212),(-.23,.212),(-.218,.17)])
    square('brass',p,[(-.263,.214),(-.245,.214)])
    for s in SIDES:
        for t in SIDES:
            rod(iron,(s*.15,y-.23,z+t*.15),(s*.23,y+.245,z+t*.23),.024)
        for k in range(2):
            pane = [(s*u,y+v,z+t*u) for v,u,t in
                    ((-.225,.15,-1),(-.225,.15,1),(.246,.23,1),(.246,.23,-1))]
            obj = panel('glass',pane)
            if k:
                c.rotate(obj,pi/2,Y,p)
    turn('brass',p,[(-.23,.12),(-.19,.09),(-.18,.046),(-.134,.06),(-.12,.083)],8)
    turn('light',p,[(-.13,.06),(-.085,.11),(.02,.114),(.13,.074),(.19,.028)],10)
    square(iron,p,[(.218,.24),(.248,.26),(.255,.286),(.276,.286),
                   (.288,.248),(.349,.14),(.422,.064)])
    square('brass',p,[(.247,.267),(.259,.29)])
    turn('brass',p,[(.399,.086),(.44,.085),(.455,.046),(.48,.068),(.512,.046),(.54,.013)],8)
    lamp((0,y,z))


def gas(black=False):
    m = 'iron' if black else 'bronze'
    disk('basalt',(0,.058,0),.35,.116,8,bevel=.022)
    turn(m,(0,0,0),[(.09,.26),(.15,.26),(.19,.213),(.24,.205),(.278,.163),
                    (.54,.142),(.58,.166),(.64,.15),(.715,.097),(1.78,.068),
                    (1.82,.101),(1.89,.086),(2.035,.082),(2.13,.143),(2.165,.167)],12)
    for y,r,h in ((.196,.225,.042),(.61,.172,.044),(1.827,.108,.034),(2.113,.14,.036)):
        disk('brass',(0,y,0),r,h,12)
    for i in range(8):
        x,z = cos(pi*i/4),sin(pi*i/4)
        rod('iron',(.16*x,.28,.16*z),(.14*x,.546,.14*z),.021,5)
    if black:
        for s in SIDES:
            # Return scroll bends under gallery and curls towards centre.
            mould(m,[(s*x,y,0) for x,y in ((.05,1.67),(.15,1.825),(.263,1.904),
                  (.303,1.976),(.292,2.044),(.24,2.083),(.17,2.067),(.144,2.023),
                  (.169,1.98),(.211,1.984))],.039,.053)
            disk('brass',(.205*s,1.99,0),.032,.068,8,Z)
            rod(m,(.239*s,2.066,0),(.1*s,2.19,0),.021)
    else:
        for s in SIDES:
            hoop('copper',(.167*s,1.993,0),.129,.022,14)
            rod(m,(.067*s,1.79,0),(.194*s,2.205,0),.022)
    lamp_box(2.46,0,m)


def wall():
    block('iron',(0,0,.057),(.214,.64,.114),.024)
    for s in SIDES:
        disk('brass',(0,s*.237,.12),.048,.037,8,Z)
    rod('iron',(0,-.26,.094),(0,-.26,.65),.044,8)
    rod('iron',(0,-.05,.643),(0,-.276,.643),.049,8)
    hoop('bronze',(0,-.105,.277),.166,.028,16,X)
    lamp_box(.257,.641,'iron')


def paper(long=False):
    y = -.56 if long else -.401
    h = .408 if long else .275
    r = .303 if long else .25
    def radius(t):
        return r*sqrt(1-(.81*t)**(4 if long else 2))
    rod('darkWood',(0,0,0),(0,y+h,0),.017)
    turn('paper',(0,y,0),[(i*h/6,radius(i/6)) for i in range(-6,7)],16,smooth=True)
    for i in range(-5,6):
        disk('bamboo',(0,y+i*h/6,0),radius(i/6)+.004,.011,16)
    for s in SIDES:
        disk('darkWood',(0,y+s*h,0),radius(1)+.022,.064,12,bevel=.01)
        disk('lacquer',(0,y+s*(h-.036),0),radius(.93)+.011,.018,16)
    # Lacquered tassel and two metal suspension beads.
    turn('lacquer',(0,y-h,0),[(-(.202 if long else .124),.046),(-.069,.016),
                              (-.055,.035),(-.028,.019)],8)
    if long:
        for i in range(6):
            a = i*pi/3
            rod('lacquer',(.018*cos(a),y-h-.08,.018*sin(a)),
                (.058*cos(a),y-h-.226,.058*sin(a)),.01,4)
    lamp((0,y,0),'paper','#ffae62',6,.84,2.35)
    pivot('pendant',(0,0,0),Z)


def string_lights():
    def sag(x):
        return -.018-.39*(1-(x/2)**2)
    mould('darkWood',[(x*.249,sag(x*.249),0) for x in range(-8,9)],.024,.026)
    for i in range(8):
        x = (i-3.5)*.5
        y = sag(x)-.138
        turn('brass',(x,y,0),[(.047,.039),(.084,.039),(.096,.016),(.145,.016)],8)
        turn('light',(x,y,0),[(-.105,.014),(-.074,.061),(-.018,.076),(.024,.062),(.052,.031)],8)
        lamp((x,y-.02,0),'lamp','#ffbe6d',3,.32,1.24)
    for s in SIDES:
        block('iron',(1.964*s,-.033,0),(.072,.066,.075),.01)


def stone_lantern():
    disk('weatheredStone',(0,.084,0),.454,.168,8,bevel=.026)
    turn('granite',(0,0,0),[(.148,.37),(.205,.37),(.245,.282),(.289,.244),(.324,.239)],8)
    turn('stone',(0,0,0),[(.318,.19),(.382,.214),(.417,.16),(.53,.132),
                         (.821,.125),(.854,.165),(.909,.164),(.951,.223)],10)
    square('granite',(0,0,0),[(.934,.158),(1.026,.288),(1.037,.356),(1.12,.356),(1.15,.284)])
    block('light',(0,1.342,0),(.322,.364,.322),.026)
    for s in SIDES:
        for t in SIDES:
            block('weatheredStone',(.216*s,1.344,.216*t),(.094,.424,.094),.013)
    square('granite',(0,0,0),[(1.52,.275),(1.58,.4),(1.622,.437),(1.67,.432),
                               (1.692,.344),(1.76,.211),(1.85,.11)])
    turn('stone',(0,0,0),[(1.829,.143),(1.881,.136),(1.907,.079),(1.959,.121),
                          (2.03,.107),(2.104,.03)],8)
    lamp((0,1.342,0),'lamp','#ffbf79',5,.78,2.1)


def wheel(pos, r, mat, axis, spokes=6, n=16):
    hoop(mat,pos,r,r*.105,n,axis)
    for i in range(spokes//2):
        a = tau*i/spokes
        u,v = r*cos(a),r*sin(a)
        delta = Vector((u,v,0) if axis == Z else (0,v,u))
        rod(mat,Vector(pos)-delta,Vector(pos)+delta,.066*r,5)
    disk(mat,pos,.208*r,.45*r,8,axis)


def gauge(x,y,z,r):
    disk('brass',(x,y,z),r,.094,14,Z,bevel=.012)
    disk('marble',(x,y,z+.05),r*.82,.018,14,Z)
    rod('iron',(x,y,z+.067),(x+.41*r,y+.49*r,z+.067),.011,4)
    for i in range(7):
        a = i*pi/6
        rod('iron',(x+r*.635*cos(a),y+r*.635*sin(a),z+.061),
            (x+r*.763*cos(a),y+r*.763*sin(a),z+.061),.007,4)


def pipes():
    # Paired feed and return. Offset pressure gauge faces the player.
    mould('copper',[(-1,.125,-.114),(.635,.125,-.114),(.754,.149,-.114),
                    (.828,.24,-.114),(.845,.355,-.114),(.845,1.8,-.114)],.201,.196)
    rod('copper',(-1,.566,-.114),(.852,.566,-.114),.112,10)
    for x in (-.927,-.242,.242,.66):
        disk('iron',(x,.566,-.114),.164,.071,10,X)
    for y in (.81,1.707):
        disk('brass',(.845,y,-.114),.15,.092,10)
    for x in (-.909,.463):
        disk('bronze',(x,.125,-.114),.125,.1,8,X)
    disk('bronze',(0,.566,-.057),.204,.28,10,Z,bevel=.019)
    rod('brass',(0,.566,.053),(0,.566,.316),.044,8)
    wheel((0,.566,.262),.25,'lacquer',Z)
    pivot('valve',(0,.566,.262),Z,'lacquer')
    rod('copper',(-.562,.642,-.114),(-.562,1.13,-.114),.046)
    gauge(-.562,1.18,-.08,.198)


def boiler():
    disk('basalt',(0,.132,0),1,.264,12,bevel=.026)
    turn('copper',(0,0,0),[(.241,.86),(.362,.893),(2.292,.893),(2.465,.843),
                            (2.592,.713),(2.68,.481),(2.724,.249)],16)
    for y in (.397,1.329,2.313):
        disk('iron',(0,y,0),.936,.121,16)
        for i in range(6):
            a = (i+.25)*pi/3
            rod('brass',(.889*cos(a),y,.889*sin(a)),(.974*cos(a),y,.974*sin(a)),.043,4)
    turn('iron',(0,0,0),[(2.667,.26),(2.742,.22),(2.756,.184),(2.91,.184),
                         (2.924,.246),(3,.246)],10)
    disk('iron',(0,.846,.838),.406,.214,14,Z)
    disk('cinder',(0,.846,.955),.302,.032,14,Z)
    for i in range(-2,3):
        h = sqrt(.32**2-(i*.102)**2)
        rod('iron',(i*.102,.846-h,.984),(i*.102,.846+h,.984),.027,5)
    for s in SIDES:
        rod('brass',(.709*s,.328,.602),(.709*s,2.469,.602),.074,7)
        rod('brass',(.709*s,2.443,.602),(.426*s,2.618,.36),.074,7)
    gauge(0,1.876,.9,.246)
    lamp((0,.846,.995),'fire','#ff752e',5,1.35,2.4)


def track():
    for i in range(12):
        x = (i-5.5)*.5
        # Rounded sleeper shoulders, flat buried underside.
        plank('wood' if i%3 else 'cedarWood',(x,-.141,0),(.235,.118,2),.013)
        for s in SIDES:
            for t in SIDES:
                disk('bronze',(x,-.062,s*.656+t*.101),.033,.062,4)
    for s in SIDES:
        plank('rust',(0,-.076,.656*s),(6,.037,.236),.011)
        plank('iron',(0,-.049,.656*s),(6,.068,.073),.011)
        plank('brass',(0,-.016,.656*s),(6,.032,.102),.011)


def cabin():
    block('iron',(0,.107,0),(3,.214,1.698),.027)
    block('lacquer',(0,.686,0),(3.057,1.022,1.776),.028)
    block('brass',(0,1.161,0),(3.118,.077,1.818),.016)
    block('bronze',(0,.318,0),(3.125,.093,1.825),.016)
    block('glass',(0,1.661,0),(2.961,.956,1.688),.022)
    for s in SIDES:
        for i in (-3,-1,1,3):
            block('darkWood',(i*.49,1.661,s*.839),(.107,1.014,.112),.014)
        block('iron',(s*1.464,1.637,0),(.104,1.048,.088),.013)
        block('lacquer',(0,.715,s*.897),(.879,1.069,.068),.018)
        for i in SIDES:
            block('brass',(.392*i,.717,s*.939),(.031,.944,.022),.01)
            rod('brass',(.61*i,.735,s*.893),(1.309*i,.735,s*.893),.033)
        disk('brass',(0,.777,s*.936),.188,.027,8,Z)
        disk('iron',(0,.777,s*.951),.127,.018,8,Z)
    block('iron',(0,2.187,0),(3.2,.162,1.9),.027)
    block('copperPatina',(0,2.3,0),(2.967,.141,1.677),.029)
    for s in SIDES:
        for t in SIDES:
            rod('iron',(.953*s,2.332,.6*t),(.509*s,3.638,.057*t),.056,8)
        wheel((s*.509,3.67,0),.206,'bronze',Z,6,14)
    rod('iron',(-.633,3.494,0),(.633,3.494,0),.069)
    pivot('carrier',(0,3.68,0),Z)


def winch():
    for s in SIDES:
        block('wood',(.956*s,1.234,0),(.243,2.468,.339),.022)
        block('iron',(.956*s,.107,0),(.315,.214,1.8),.019)
        for t in SIDES:
            rod('cedarWood',(.956*s,.128,.773*t),(.956*s,2.159,0),.103,6)
        disk('bronze',(.729*s,1.199,0),.477,.101,12,X)
    block('darkWood',(0,2.469,0),(2.8,.262,.47),.025)
    disk('iron',(0,1.199,0),.102,2.562,10,X)
    profile = [(-.695,.34)]+[(i*.072,.386 if i%2 else .356) for i in range(-9,10)]+[(.695,.34)]
    drum = turn('thatch',(0,1.199,0),profile,10)
    c.rotate(drum,-pi/2,Z,(0,1.199,0))
    wheel((1.216,1.199,0),.533,'bronze',X,8,14)
    disk('bronze',(1.295,1.63,0),.055,.21,7,X)
    pivot('drum',(0,1.199,0),X,'bronze','thatch')
    rod('bamboo',(.331,1.172,.358),(.331,2.522,.211),.042)


def relief(mat, xy, depth, bevel=0):
    """Closed front/back relief from a CCW outline."""
    n = len(xy)
    verts = [(x,y,z) for z in (-depth/2,depth/2) for x,y in xy]
    faces = [tuple(reversed(range(n))),tuple(range(n,2*n))]
    for i in range(n):
        k = (i+1)%n
        faces.append((i,k,k+n,i+n))
    return c.mesh(mat,verts,faces,mat,bevel)


def sign(city=None):
    # Local XY for the emblem. Rotate the entire bracket onto a +Z wall normal.
    ground = city is None
    face, metal = {
        None: ('wood','brass'), 'blackwell': ('slate','brass'),
        'yoimi': ('lacquer','gold'), 'alden': ('darkWood','gold'),
        'ashport': ('darkWood','copperPatina'), 'kalmor': ('basalt','copper'),
        'mornhall': ('weatheredStone','bronze'), 'sylvane': ('cedarWood','leaf'),
        'velk': ('lacquer','marble')}[city]
    if ground:
        block('darkWood',(.095,-.916,0),(.157,2.692,.153),.016)
        block('iron',(.095,-2.137,0),(.19,.266,.2),.016)
    else:
        block('iron',(.046,.093,0),(.092,.841,.202),.015)
    rod('iron',(.05,.477,0),(1.366,.477,0),.045,8)
    rod('iron',(.066,.088,0),(.499,.476,0),.033,6)
    disk(metal,(1.337,.477,0),.062,.127,8,X)
    for x in (.493,1.148):
        rod('bronze',(x,.251,0),(x,.498,0),.024)
        disk(metal,(x,.228,0),.042,.145,8,Z)
    outline = [(-.481,-.187),(-.385,-.27),(0,-.376),(.385,-.27),(.481,-.187),
               (.481,.207),(.406,.29),(-.406,.29),(-.481,.207)]
    def crest(mat, poly, d=.166,b=0):
        return relief(mat,[(.82+x,y) for x,y in poly],d,b)
    crest('iron',outline,.096,.019)
    crest(metal,[(x*.944,y*.913) for x,y in outline],.108)
    crest(face,[(x*.873,y*.819) for x,y in outline],.13)
    def line(*xy, w=.034):
        mould(metal,[(.82+x,y,0) for x,y in xy],w,.162)
    def dot(x,y,r):
        disk(metal,(.82+x,y,0),r,.174,10,Z)
    if city == 'blackwell':
        # Arched bridge and a suspended drop.
        for s in SIDES:
            c.arch('span',(.82+s*.149,-.097,0),.299,.182,.039,.163,metal,steps=4)
            line((.297*s,-.154),(.297*s,.158))
        line((-.363,.103),(.363,.103))
        dot(0,-.171,.046)
    elif city == 'yoimi':
        line((-.318,.176),(-.178,.133),(.178,.133),(.318,.176),w=.053)
        line((-.234,.04),(.234,.04))
        for s in SIDES:
            line((.152*s,-.177),(.127*s,.145),w=.046)
        dot(0,-.041,.065)
    elif city == 'alden':
        line((-.13,-.178),(.117,.152))
        for i in range(3):
            for s in SIDES:
                x,y = -.056+i*.069,-.083+i*.09
                line((x,y),(x+.066-.08*s,y+.072+.061*s),w=.046)
    elif city == 'ashport':
        line((0,-.188),(0,.149),w=.042)
        line((-.238,-.019),(-.18,-.123),(0,-.205),(.18,-.123),(.238,-.019))
        line((-.129,.043),(.129,.043))
        dot(0,.14,.061)
    elif city == 'kalmor':
        crest(metal,[(-.198,-.17),(-.128,-.092),(-.14,.002),(-.269,.107),
                     (.293,.107),(.159,.006),(.083,-.019),(.108,-.093),(.181,-.17)])
    elif city == 'mornhall':
        crest(metal,[(-.206,-.127),(-.14,-.034),(-.113,.102),(0,.173),
                     (.113,.102),(.14,-.034),(.206,-.127)])
        dot(0,-.164,.042)
    elif city == 'sylvane':
        crest(metal,[(-.181,-.098),(-.149,.062),(-.027,.14),(.237,.17),
                     (.156,-.053),(.062,-.123),(-.063,-.145)])
        mould('brass',[(.57,-.192,0),(.952,.102,0)],.024,.183)
    else:
        dot(0,0,.081)
        for i in range(8 if city else 4):
            a = i*tau/(8 if city else 4)
            line((.106*cos(a),.106*sin(a)),(.194*cos(a),.194*sin(a)))
    c.rotate(list(bpy.context.scene.objects),-pi/2,Y)
    if ground:
        for o in bpy.context.scene.objects:
            o.location += c.to_blender((0,2.27,-.7))


def crates():
    for x,y,z,w,h,d,mat in ((-.446,0,-.193,.853,.776,.976,'wood'),
                           (.441,0,.183,.838,.771,.954,'cedarWood'),
                           (-.102,.774,-.092,.77,.706,.747,'wood')):
        mid = y+h/2
        block(mat,(x,mid,z),(w,h,d),.023)
        for s in SIDES:
            block('darkWood',(x,mid+s*(h*.5-.048),z),(w+.055,.119,d+.055),.012)
            mould('cedarWood',[(x-.355*w,y+.092,z+s*d/2),
                                (x+.355*w,y+h-.092,z+s*d/2)],.083,.043)
            for t in SIDES:
                rod('iron',(x+s*(w/2-.046),y+.026,z+t*(d/2-.02)),
                    (x+s*(w/2-.046),y+h-.026,z+t*(d/2-.02)),.055,4)
            for t in (-1,0,1):
                u = x+t*w*.24
                rod('darkWood',(u,y+h,z-d*.47),(u,y+h,z+d*.47),.009,4)


def barrels():
    for x,y,mat in ((-.405,.012,'wood'),(.405,.012,'cedarWood'),(0,.859,'darkWood')):
        z = -.053 if y>.5 else .053
        turn(mat,(x,y,z),[(0,.344),(.044,.361),(.226,.382),(.425,.394),
                          (.623,.383),(.807,.361),(.852,.343)],12)
        for h,r in ((.065,.373),(.259,.398),(.592,.398),(.79,.373)):
            disk('iron',(x,y+h,z),r,.055,12)
        disk('wood',(x,y+.855,z),.301,.025,12)
        disk('brass',(x+.162,y+.872,z),.046,.022,6)
        for i in range(6):
            a = i*tau/6
            rod('bronze',(x+.363*cos(a),y+.592,z+.363*sin(a)),
                (x+.405*cos(a),y+.592,z+.405*sin(a)),.018,4)


def shade(w, d, h):
    # Continuous fluted canvas. Scallops follow each stripe, rope hem at the front.
    count = 9
    for i in range(count):
        mat = 'carpet' if i%2 == 0 else 'velvet'
        x = (i/count-.5)*w
        pts = []
        for j in range(8):
            t = min(1,j/5)
            for k in range(6):
                u = k/5
                fold = sin(pi*u)
                z = d*(t-.5)
                y = h-.036-.46*t-.104*sin(pi*t)-.032*fold
                if j>5:
                    y -= (j-5)*(.066+.056*fold)
                    z += (j-5)*.009*fold
                pts.append((x+u*w/count,y,z))
        faces = [(a,a+6,a+7,a+1) for j in range(7) for k in range(5) for a in [j*6+k]]
        cloth = c.mesh('valance',pts,faces,mat,smooth=True,double_sided=True)
        cloth['cloth_grid'] = [5,7]
        mould('brass',[(a,b,d/2+.022) for a,b,_ in pts[-6:]],.017,.014)
    for s in SIDES:
        rod('darkWood',(-w/2,h-.312-s*.23,s*d/2),(w/2,h-.312-s*.23,s*d/2),.044,8)


def awning():
    shade(3.15,1.287,.507)
    for s in SIDES:
        x = 1.483*s
        block('iron',(x,-.045,-.63),(.121,.993,.102))
        rod('bronze',(x,-.481,-.627),(x,-.036,.641),.031)
    for o in bpy.context.scene.objects:
        o.location += c.to_blender((0,0,.681))


def stall():
    shade(3.5,2.113,2.6)
    block('wood',(0,.488,.146),(2.984,.976,1.381),.022)
    for s in SIDES:
        for t in SIDES:
            h = 2.358-t*.23
            block('darkWood',(s*1.529,h/2,t*.94),(.134,h,.134))
            rod('bamboo',(s*1.529,h-.53,t*.94),(s*1.047,h-.044,t*1.018),.046)
            rod('wood',(s*1.529,h-.04,t*.94),(s*1.529,h-.04,t*1.077),.065)
    block('darkWood',(0,.966,.148),(3.078,.118,1.511))
    block('cedarWood',(0,.168,.846),(3.079,.142,.071))
    c.cloth('skirt',(0,.743,.89),2.752,.363,'velvet',folds=9,amplitude=.03,sag=.061,rows=3)
    for i,mat in enumerate(('lacquer','leaf','thatch')):
        x = (i-1)*.909
        block('cedarWood',(x,1.093,.476),(.832,.154,.686))
        for j in range(3):
            for k in range(2):
                turn(mat,(x+.228*(j-1),1.172+.046*k,.318+.266*k),
                     [(-.048,.062),(.034,.113),(.143,.086),(.171,.037)],6)
        rod('wood',(x-.243,1.108,.121),(x-.243,1.553,.121),.017)
        panel('parchment',[(x+u,1.49+v,.151) for u,v in
                            ((-.38,-.056),(-.108,-.056),(-.108,.087),(-.38,.087))])


def bench():
    for i in range(3):
        plank('cedarWood',(0,.48,.174*(i-1)),(2.08,.073,.158))
    for i in range(2):
        p = (0,.737+i*.183,-.286-i*.042)
        c.rotate(block('wood',p,(2.08,.166,.073)), -.225,X,p)
    for s in SIDES:
        x = .83*s
        block('iron',(x,.419,0),(.087,.083,.638))
        for t in SIDES:
            rod('iron',(x,.039,t*.271),(x,.419,t*.169),.044)
            disk('bronze',(x,.023,t*.271),.081,.046,8)
        rod('iron',(x,.396,-.231),(x,1.024,-.371),.038)
        hoop('bronze',(x,.56,.098),.163,.025,14,X)
        block('darkWood',(x,.745,-.017),(.123,.062,.591))
        for i in range(2):
            disk('brass',(x,.734+i*.183,-.25-i*.042),.022,.035,6,Z)


def notice():
    for s in SIDES:
        plank('wood',(s*.943,1.098,0),(.148,2.196,.16),.018)
        plank('iron',(s*.943,.141,0),(.179,.282,.193))
    block('darkWood',(0,1.517,0),(1.861,1.178,.095))
    for i in range(5):
        x = (i-2)*.33
        y = 1.637+.079*cos(i*3)
        h = .487+.17*cos(i*2.1)
        p = (x,y,.058)
        c.rotate(plank('parchment' if i!=2 else 'plaster',p,(.302,h,.026),.01),
                 .107*sin(i*2.647),Z,p)
        disk('lacquer',(x,y+h*.36,.084),.037,.024,8,Z)
        for j in range(3):
            rod('wood',(x-.081,y-j*.059,.072),(x+.066-.028*(j%2),y-j*.059,.072),.009,4)
    block('cedarWood',(0,.923,.044),(2.145,.087,.252))
    c.roof('hood',(0,2.143,0),2.326,.678,.214,'slate',tiles=6,rows=2,lift=.052)


def flowers():
    plank('cedarWood',(0,.207,0),(1.488,.392,.475),.022)
    plank('darkWood',(0,.388,0),(1.564,.078,.552))
    plank('mud',(0,.433,0),(1.391,.041,.394))
    for s in SIDES:
        block('iron',(s*.544,.22,0),(.066,.439,.492))
    for i in range(5):
        x = .286*(i-2)
        c.canopy('leaves',(x,.528,0),.257,layers=2,cards=8,seed=11+i)
        for j in range(3):
            p = (x+.084*(j-1),.698+.09*sin(i*7+j*4),.133*(1-j))
            rod('leaf',(x,.442,0),p,.014,4)
            turn(('lacquer','velvet','parchment')[(i+j)%3],p,
                 [(-.056,.022),(.011,.077),(.047,.051)],5)
            disk('gold',(p[0],p[1]+.049,p[2]),.031,.019,5)


def bollard():
    disk('iron',(0,.076,0),.227,.152,10,bevel=.021)
    turn('iron',(0,0,0),[(.11,.185),(.185,.191),(.227,.143),(.296,.115),
                        (.733,.101),(.787,.137),(.834,.131),(.879,.167),
                        (.923,.161),(.982,.106),(1.013,.042)],12)
    for h,r in ((.226,.152),(.78,.151),(.87,.168)):
        disk('brass',(0,h,0),r,.038)
    for s in SIDES:
        hoop('bronze',(.16*s,.616,0),.072,.023,12)


def pier():
    turn('cedarWood',(0,0,0),[(0,.224),(.467,.245),(1.397,.219),(1.54,.232),(1.576,.212)],10)
    disk('wood',(0,1.571,0),.21,.035,10)
    for y in (.226,1.396):
        disk('rust',(0,y,0),.25,.111,10,bevel=.014)
    for i in range(3):
        hoop('thatch',(0,1.064+.063*i,0),.246,.037,13,Y)
    for s in SIDES:
        rod('darkWood',(.065*s,1.591,.154),(.074*s,1.591,-.118),.008,4)


def mooring():
    block('iron',(0,.075,0),(.863,.15,.61),.027)
    for s in SIDES:
        for t in SIDES:
            disk('bronze',(.328*s,.169,.216*t),.05,.053,6)
    turn('rust',(0,0,0),[(.146,.294),(.204,.247),(.242,.178),(.639,.161),
                         (.701,.251),(.799,.254),(.839,.199)],12)
    rod('iron',(-.464,.536,0),(.464,.536,0),.082,10)
    for i in range(3):
        hoop('thatch',(0,.263+.066*i,0),.205,.038,14,Y)
    for s in SIDES:
        disk('brass',(s*.439,.536,0),.101,.043,8,X)


def hydrant():
    disk('iron',(0,.077,0),.239,.154,10,bevel=.019)
    turn('lacquer',(0,0,0),[(.113,.167),(.189,.2),(.221,.161),(.71,.157),
                             (.796,.221),(.873,.202),(.96,.147),(1.009,.072)],12)
    for h,r in ((.206,.204),(.786,.238),(.858,.219),(1.034,.067)):
        disk('brass',(0,h,0),r,.049,10)
    for s in SIDES:
        disk('iron',(.201*s,.553,0),.109,.193,8,X)
        disk('brass',(.311*s,.553,0),.128,.079,8,X,bevel=.012)
        disk('iron',(.371*s,.553,0),.071,.052,6,X)
    disk('brass',(0,.511,.189),.13,.168,10,Z)
    disk('iron',(0,.511,.291),.089,.065,6,Z)
    for i in range(5):
        hoop('iron',(.28-.035*i,.423-.065*i,.064+.03*i),.043,.01,8,
             X if i%2 else Z,4)


def rope():
    # Continuous braided coil and free tail with an eye at the end.
    pts = []
    for i in range(81):
        a = i*tau/16
        r = .109+.0047*i
        pts.append((r*cos(a),.046,-r*sin(a)))
    pts.extend([(.47,.108,-.191),(.313,.135,-.38),(.14,.135,-.425),
                (-.027,.134,-.344),(-.334,.129,.036),(-.473,.06,.275)])
    # Sweep a hexagonal cross-section with a vertical seam.
    verts,faces = [],[]
    for i,p in enumerate(pts):
        tangent = (Vector(pts[min(len(pts)-1,i+1)])-Vector(pts[max(i-1,0)])).normalized()
        across = tangent.cross(c.UP).normalized()
        up = across.cross(tangent)
        for j in range(6):
            a = tau*j/6
            verts.append(Vector(p)+.041*(up*cos(a)+across*sin(a)))
            if i:
                b,k = i*6,(j+1)%6
                faces.append((b-6+j,b-6+k,b+k,b+j))
    faces.extend([tuple(reversed(range(6))),tuple(range(len(verts)-6,len(verts)))])
    c.mesh('coil',verts,faces,'thatch',smooth=True)
    hoop('thatch',(-.519,.045,.338),.096,.034,12,Y)
    disk('bronze',(-.444,.061,.229),.053,.081,8,(-.55,-.25,.85),.012)


def anchor():
    block('iron',(0,.732,0),(.143,1.369,.142),.024)
    hoop('iron',(0,1.538,0),.167,.046,18)
    block('darkWood',(0,1.213,0),(1.202,.153,.172),.017)
    for s in SIDES:
        block('bronze',(.477*s,1.213,0),(.084,.183,.205),.012)
        mould('iron',[(s*x,y,0) for x,y in ((0,.067),(.247,.133),(.443,.238),(.581,.382),
                                             (.664,.566))],.126,.143)
        poly = [(.432,.526),(.815,.411),(.67,.861)]
        relief('iron',[(s*x,y) for x,y in poly[::s]],.154,.014)
        disk('brass',(.478*s,1.213,.098),.041,.049,6,Z)
    disk('bronze',(0,.146,0),.117,.183,10,Z)


def cart():
    # Through axle. Travel along X. Three canvas bows and a rolled-back hood.
    disk('iron',(-.137,.483,0),.076,1.61,10,Z)
    block('darkWood',(-.158,.621,0),(2.031,.154,1.184),.019)
    for s in SIDES:
        wheel((-.137,.483,.719*s),.437,'bronze',Z,10,20)
        disk('brass',(-.137,.483,.817*s),.086,.063,10,Z)
        for j in range(3):
            block('wood',(-.159,.787+.161*j,.546*s),(2.031,.144,.089))
        for x in (-1.084,.107,.78):
            block('iron',(x,.907,.617*s),(.083,.637,.064))
        rod('cedarWood',(.463,.622,.396*s),(2.012,.959,.396*s),.067,8)
        rod('iron',(.701,.604,.416*s),(.793,.027,.477*s),.045)
    block('cedarWood',(-1.143,.92,0),(.09,.507,1.16))
    for x in (-1.1,-.474,.147):
        obj = c.arch('bow',(x,1.144,0),1.128,.671,.059,.055,'bamboo',steps=5)
        c.rotate(obj,pi/2,Y,(x,1.144,0))
    pts = []
    for i in range(9):
        for j in range(11):
            a = j*pi/10
            r = .031-.027*sin(i*pi/4)**2
            pts.append((-1.157+i*.17,1.113+(.697+r)*sin(a),(.571+r)*cos(a)))
    hood = c.mesh('canvas',pts,[(a,a+1,a+12,a+11) for i in range(8)
                  for j in range(10) for a in [i*11+j]],'parchment',double_sided=True,smooth=True)
    hood['cloth_grid'] = [10,8]
    pivot('wheels',(-.572,.483,0),Z,'bronze','brass')
    for o in bpy.context.scene.objects:
        o.location += c.to_blender((-.435,0,0))



def floorboards(curves, top):
    # Five tapered boards share their edges with the inner strakes. Cut the
    # caulking grooves into the surface so even the seams occlude the water.
    profile = [(-1,top)]
    for z in (-.6,-.2,.2,.6):
        profile.extend(((z-.018,top),(z,top-.010),(z+.018,top)))
    profile.append((1,top))
    assert all(.055 <= y <= .070 for _,y in profile)
    verts,faces = [],[]
    n = len(profile)+2
    for ring in curves:
        x,y,r = ring[8]
        assert y == top and ring[7] == (x,y,-r)
        a = len(verts)
        # Include both returns to the chine so the edge vertices are welded.
        verts.append(ring[6])
        verts.extend((x,height,r*z) for z,height in profile)
        verts.append(ring[9])
        if a:
            # Mirror the diagonals on the two returns. A split from the
            # wide chine to the narrow sole would cut through the bow.
            faces.extend(((a-n,a-n+1,a),(a-n+1,a+1,a)))
            faces.extend((i-n,i-n+1,i+1,i) for i in range(a+1,a+n-2))
            i = a+n-2
            faces.extend(((i-n,i-n+1,i+1),(i-n,i+1,i)))
    c.mesh('floorboards',verts,faces,'darkWood')


def hull(fishing=False):
    # Each closed cross section traces the outside, rolled gunwale and inside.
    # The keel sits below the water-line origin. Bow points along +X.
    L,H,W = (3.425,1.07,1.178) if fishing else (1.963,.656,.731)
    frames = [(-1,.52,.185),(-.818,.794,.083),(-.53,.971,.024),(-.19,1,0),
              (.173,.984,.0),(.48,.887,.044),(.727,.659,.118),(.927,.292,.244),(1,.045,.36)]
    deck = .068
    assert deck < .363*H-.071/2
    curves = []
    for u,w,lift in frames:
        b = w*W
        h = H*(.63+lift)
        low = H*(-.361+lift)
        # Follow the original inner skin up to the raised sole. At the tips
        # the chine rises above the sole, so intersect the lower plank there.
        chine = low+H*.328
        knee = max(chine,deck+.025)
        def inner_width(y):
            if y < chine:
                return b*(.295+.416*max(0,(y-low-.094)/(chine-low-.094)))
            return b*(.711+.167*(y-chine)/(h-.021-chine))
        # The last bay twists sharply across its triangle diagonal. Keep the
        # sole inside the narrower keel plank for the entire length of it.
        radius = .295*b if u >= frames[-2][0] else inner_width(deck)
        curves.append([(u*L,y,s*z) for s in SIDES for z,y in
                       [(.331*b,low),(.796*b,low+H*.272),(b,h-.021),
                        (b-.007,h),(.891*b,h),(.878*b,h-.021),(inner_width(knee),knee),
                        (radius,deck)][::(-s)]])
    floorboards(curves,deck)
    for j in range(16):
        if j in (6,7,8):
            continue
        k = (j+1)%16
        verts = [p for ring in curves for p in (ring[j],ring[k])]
        mat = ('brass' if j in (3,11) else 'darkWood' if j in (2,4,10,12,15)
               else 'cedarWood' if j in (1,13) else 'wood')
        c.mesh('strake',verts,[(a,a+1,a+3,a+2) for a in range(0,len(verts)-2,2)],mat)
    for i in (0,-1):
        panel('cedarWood',[curves[i][j] for j in (0,1,2,3,12,13,14,15)])
    for s in SIDES:
        for j,k in ((.852,.097),(.954,.449)):
            ps = [(u*L,H*(lift+k),w*W*j*s) for u,w,lift in frames]
            for a,b in zip(ps,ps[1:]):
                rod('darkWood' if j<.9 else 'brass',a,b,.026,5)
    for x,w in ((-.664,.819),(-.236,.964),(.293,.942),(.613,.717)):
        block('cedarWood',(x*L,.363*H,0),(.18*L,.071,w*W*1.893))
    for s in SIDES:
        rod('darkWood',(.491*L,.226*H,s*.51*W),(-.663*L,.667*H,s*.716*W),.035,7)
        p = (-.611*L,.652*H,s*.716*W)
        c.rotate(block('wood',p,(.47,.041,.148)), -.169,Z,p)
    if fishing:
        block('darkWood',(-.224,.43,0),(3.34,.153,1.986))
        block('cedarWood',(-.947,1.016,0),(1.478,1.073,1.593))
        block('glass',(-.947,1.703,0),(1.426,.674,1.547))
        for s in SIDES:
            for x in (-1.626,-.947,-.268):
                block('darkWood',(x,1.728,s*.759),(.084,.757,.086))
            rod('thatch',(1.005,3.926,0),(-2.961,.803,.71*s),.024)
            rod('thatch',(1.005,3.926,0),(2.89,.949,.374*s),.024)
            rod('wood',(.987,3.419,0),(.987,3.419,1.32*s),.061,8)
            hoop('thatch',(-.967,1,.841*s),.28,.065,16)
        # Gathered canvas is lashed to the spar at each scallop.
        for i in range(4):
            z = (i-1.5)*.622
            cloth = c.cloth('furled sail',(.987,3.298,z),.641,.25,
                            'parchment',folds=2,amplitude=.052,sag=.123,rows=2)
            c.rotate(cloth,pi/2,Y,(.987,3.298,z))
        for i in range(-2,3):
            rod('thatch',(.987,3.486,i*.622),(.987,3.117,i*.622),.025)
        block('copperPatina',(-.935,2.109,0),(1.838,.178,1.954))
        turn('wood',(1.005,0,0),[(.38,.123),(1.367,.109),(4.11,.057)],10)
        disk('bronze',(1.005,4.134,0),.091,.104,8)
        panel('lacquer',[(1.02,4.073,0),(.328,3.906,.17),(1.02,3.713,0)])
        for i in range(7):
            x = -2.905+i*.192
            rod('thatch',(x,.853,-.813),(x,.853,.834),.028)
            rod('wood',(-2.962,.834,(i-3)*.252),(-1.759,.834,(i-3)*.252),.028)
        for s in SIDES:
            rod('wood',(-2.899,.348,s*.754),(-2.899,.923,s*.754),.058)
    pivot('roll',(0,0,0),X)


# Tier 2 fallback for all base parts. Extension names are directly addressable.
BUILD = {
    'gasLamp':gas, 'gasLamp.blackwell':lambda:gas(True), 'boiler':boiler,
    'pipes':pipes, 'lantern':paper, 'tram':track, 'cableCar':cabin, 'winch':winch,
    'signboard':sign, 'crates':crates, 'barrelStack':barrels, 'marketStall':stall,
    'stoneLantern':stone_lantern, 'paperLantern':lambda:paper(True),
    'stringLights':string_lights, 'bench':bench, 'bollard':bollard,
    'mooringPost':mooring, 'hydrant':hydrant, 'noticeBoard':notice,
    'awning.stripe':awning, 'flowerBox':flowers, 'cart':cart, 'rowboat':hull,
    'fishingBoat':lambda:hull(True), 'pierPost':pier, 'rope':rope, 'anchor':anchor,
    'lampPost.wall':wall, **{'shopSign.'+city:lambda city=city:sign(city) for city in CITIES}
}
SUSPENDED = {'lantern','paperLantern','stringLights'}
LUMINAIRES = SUSPENDED | {'gasLamp','gasLamp.blackwell','stoneLantern','lampPost.wall'}
VEHICLES = {'cableCar','marketStall','cart','rowboat','fishingBoat'}


def anchor_for(name):
    if name in SUSPENDED:
        return 'top-center'
    if name in ('rowboat','fishingBoat'):
        return 'waterline-center'
    if name == 'tram':
        return 'road-center'
    if name in ('lampPost.wall','awning.stripe') or name.startswith('shopSign.'):
        return 'wall-center'
    return 'ground-center'


def check_file(data, entry, limit):
    magic,version,length,n,kind = struct.unpack_from('<4sIII4s',data)
    assert (magic,version,length,kind) == (b'glTF',2,len(data),b'JSON')
    assert length <= 300000 and hashlib.sha256(data).hexdigest() == entry['sha256']
    doc = json.loads(data[20:20+n])
    assert 'images' not in doc and len(doc['meshes']) == 1
    assert [m['name'] for m in doc['materials']] == entry['materials']
    assert set(entry['materials']) <= c.ALL_MATERIALS
    low, high, levels, count = [math.inf]*3, [-math.inf]*3, set(), 0
    for primitive in doc['meshes'][0]['primitives']:
        a = {k:doc['accessors'][v] for k,v in primitive['attributes'].items()}
        assert set(a) == {'POSITION','NORMAL','TEXCOORD_0','COLOR_0'}
        assert len({v['count'] for v in a.values()}) == 1
        for i in range(3):
            low[i] = min(low[i],a['POSITION']['min'][i])
            high[i] = max(high[i],a['POSITION']['max'][i])
        color = a['COLOR_0']
        assert color['normalized'] and color['componentType']==5121 and color['type']=='VEC4'
        offset = doc['bufferViews'][color['bufferView']]['byteOffset']+28+n
        for r,g,b,alpha in struct.iter_unpack('4B',data[offset:offset+4*color['count']]):
            assert r == g == b and alpha == 255
            levels.add(r)
        count += doc['accessors'][primitive['indices']]['count']
    assert count == 3*entry['triangles']['lod0'] <= limit*3 and len(levels)>5
    for i,d in enumerate(entry['dimensions']):
        assert abs((high[i]-low[i])/d-1) <= .05
    if entry['anchor']=='ground-center':
        assert abs(low[1])<1e-4
    if entry['anchor'] in ('top-center','road-center'):
        assert abs(high[1])<1e-4
    for spec in entry['lights'] + entry['pivots']:
        assert all(a-.001<=x<=b+.001 for a,x,b in zip(low,spec['point'],high))
        assert set(spec.get('materials',[])) <= set(entry['materials'])
    assert bool(set(entry['materials']) & {'light','paper','cinder'}) == bool(entry['lights'])
    if entry['part']=='gasLamp':
        assert {'light','glass','iron'} <= set(entry['materials'])
        glass = entry['materials'].index('glass')
        pane = next(p for p in doc['meshes'][0]['primitives'] if p['material']==glass)
        assert doc['accessors'][pane['indices']]['count']==24


def produce(name, staging, nominal):
    c.reset()
    lights.clear()
    pivots.clear()
    BUILD[name]()
    anchor_name = anchor_for(name)
    ground = anchor_name=='ground-center'
    for obj in bpy.context.scene.objects:
        if obj.modifiers:
            norm = obj.modifiers.new('Weighted corners','WEIGHTED_NORMAL')
            norm.keep_sharp = True
    base,_,suffix = name.partition('.')
    part = base if base in PARTS else None
    stem = name+'.t2' if part and not suffix else name
    asset = 'street.'+stem
    file = staging/(stem+'.glb')
    limit = 2000 if name in LUMINAIRES else 4000 if name in VEHICLES else 1500
    result = c.export_glb(file,ground=ground,name=asset,max_triangles=limit,max_bytes=300000)
    size = [round(b-a,5) for a,b in zip(*result['bounds'])]
    print(f"{asset:30} {result['triangles']:4} tris {result['bytes']:7} B   {size}",flush=True)
    entry = dict(file=file.name,part=part,tier=2,variant=suffix if suffix in CITIES else None,
                 dimensions=nominal[part] if part else size,anchor=anchor_name,
                 materials=result['materials'],triangles={'lod0':result['triangles']},
                 lights=list(lights),pivots=list(pivots),collider='none',
                 sha256=hashlib.sha256(file.read_bytes()).hexdigest())
    check_file(file.read_bytes(),entry,limit)
    return asset,entry



from kit_architecture import regions, verify_regions

MARKET = """coveredWagon quayBitts mooredSkiff festivalLine guildBoard drawWell oreCart
streetPlanter snowLantern awningReed awningSilk signSmith signHerb signFish"""
MARKET_BACKUP=dict(zip(MARKET.split(),('street.'+k for k in """
cart mooringPost rowboat stringLights noticeBoard barrelStack.t2 cart
flowerBox stoneLantern awning.stripe awning.stripe shopSign.kalmor shopSign.sylvane shopSign.ashport
""".split()),strict=True))


def market(a,k):
    box,rod,turn,disc=a.box,a.rod,a.turn,a.disc
    if k in ('oreCart','coveredWagon'):
        ore=k=='oreCart'
        r=.31 if ore else .51
        for s in SIDES:
            x=s*(.71 if ore else 1.01)
            rod('iron',(x,r,-1),(x,r,1),.096)
            for z in (-.89,.89):
                if ore:
                    rod('iron',(x,r,z-.1),(x,r,z+.1),r,12)
                    rod('brass',(x,r,z-.12),(x,r,z+.12),.12)
                else:
                    a.wheel(x,r,z,r*.94,'iron',12)
        if ore:
            box('iron',(0,.49,0),(2.04,.22,1.43),.052)
            for s in SIDES:
                pos=(0,1.08,s*.72)
                c.rotate(box('rust',pos,(2.45,1.11,.13),.032),s*.18,X,pos)
                box('iron',(0,1.63,s*.81),(2.67,.14,.17),.03)
                pos=(s*1.14,1.08,0)
                c.rotate(box('iron',pos,(.16,1.19,1.49),.03),-s*.23,Z,pos)
                for x in (-.84,0,.84):
                    rod('iron',(x,.49,s*.69),(x,1.64,s*.88),.066)
                    if not a.far:
                        for y in (.72,1.37):
                            rod('brass',(x,y,s*(.66+.18*y)),(x,y,s*(.73+.18*y)),.052)
            box('basalt',(0,1.51,0),(2.19,.14,1.39))
            for i in range(12):
                x,z=i%4*.5-.74,i//4*.48-.47
                turn('crystal' if i%5==0 else 'obsidian',(x,1.52,z),
                     [(0,.32),(.16,.27),(a.rng.uniform(.31,.59),.069)],5)
        else:
            box('darkWood',(0,.73,0),(3.12,.24,1.47),.031)
            for s in SIDES:
                for i in range(3):
                    box('cedarWood',(0,.92+.18*i,.72*s),(3.11,.17,.13),.014)
                rod('wood',(1.33,.71,s*.51),(3.16,.51,s*.41),.066)
            # Canvas bowed over transverse hoops, open at both ends.
            n=6 if a.far else 14
            for i in range(5):
                u=-1.52+.61*i
                pts=[(x,1.32+1.22*sin(j*pi/n),.92*cos(j*pi/n))
                     for j in range(n+1) for x in (u,u+.61)]
                c.mesh('tilt',pts,[(j,j+1,j+3,j+2) for j in range(0,2*n,2)],
                       'velvet' if i in (0,4) else 'parchment',double_sided=True)
                if not a.far:
                    for p,q in zip(pts[::2],pts[2::2]):
                        rod('darkWood',p,q,.032,5)
                for s in SIDES:
                    rod('wood',(u,.71,.77*s),(u,1.34,.91*s),.052)
            box('wood',(-.72,1.13,0),(.82,.68,1.22),.03)
    elif k=='quayBitts':
        box('weatheredStone',(0,.12,0),(1.84,.24,.92),.041)
        for s in SIDES:
            x=.52*s
            turn('iron',(x,.19,0),[(0,.33),(.16,.33),(.22,.2),(.81,.2),(.87,.32),(1,.32)])
            for y in (.54,.64,.74):
                disc('thatch',(x,y,0),.24,.091)
            rod('thatch',(-.53,.64,.19*s),(.53,.74,-.19*s),.054)
            if not a.far:
                for j in range(6):
                    disc('rust',(x+.26*cos(j*pi/3),.36,.26*sin(j*pi/3)),.036,.042,6)
    elif k=='mooredSkiff':
        # Bow faces +Z. The bottom of the keel sits .32 m below the water.
        frames=[(-2.42,.46,.86),(-1.36,.87,.74),(.22,.91,.71),(1.48,.68,.81),(2.58,.06,1.14)]
        for s in SIDES:
            for (z,w,h),(v,b,y) in zip(frames,frames[1:]):
                verts=[(t*r*s,f*g,p) for p,r,g in ((z,w,h),(v,b,y))
                       for t,f in ((.19,0),(.78,.34),(1,1))]
                c.mesh('hull',verts,[(0,1,4,3),(1,2,5,4)],'wood',double_sided=True)
                rod('darkWood',(s*w,h,z),(s*b,y,v),.066)
                rod('bronze',(s*w*.91,h*.72,z),(s*b*.91,y*.72,v),.032)
            z,w,h=frames[-1 if s>0 else 0]
            c.mesh('stem',[(-w,h,z),(w,h,z),(.19*w,0,z),(-.19*w,0,z)],[(0,1,2,3)],'wood',double_sided=True)
        box('darkWood',(0,.27,0),(1.06,.12,3.47))
        for z in (-1.56,-.53,.44,1.34):
            box('cedarWood',(0,.69,z),(1.56,.1,.28),.014)
        rod('wood',(0,.26,-1.56),(0,1.96,-1.56),.062)
        rod('wood',(0,1.92,-1.56),(.51,1.92,-1.56),.047)
        a.lamp(.42,1.64,-1.56,.2)
        for s in SIDES:
            rod('wood',(.38*s,.71,-1.61),(.99*s,.89,1.22),.045)
        rod('thatch',(0,1.11,2.56),(.61,1.23,3.31),.046)
        a.mount.update(waterY=.32,bow='+Z')
    elif k=='festivalLine':
        for x in (-3.5,3.5):
            turn('lacquer',(x,0,0),[(0,.17),(.51,.16),(.56,.09),(4.16,.09)])
            disc('brass',(x,4.12,0),.12,.18)
        def cable(x): return x,3.42+.055*x*x,0
        for i in range(8):
            x=(i-4)*.875
            rod('darkWood',cable(x),cable(x+.875),.028)
            if i:
                a.lamp(x,cable(x)[1]-.27,0,.22 if i%2 else .18,'paper' if i%2 else 'light')
                if not a.far:
                    c.cloth('ribbon',(x,cable(x)[1]-.72,0),.11,.41,'velvet',folds=1,rows=2)
        a.mount.update(axis='Z',clearWidth=6.63,clearHeight=2.32)
    elif k=='guildBoard':
        for x in (-1.18,1.18):
            box('darkWood',(x,1.36,0),(.19,2.72,.21),.013)
            box('granite',(x,.26,0),(.39,.52,.42),.029)
        box('cedarWood',(0,1.72,0),(2.52,1.61,.17),.032)
        a.roof('tile',(0,2.61,0),3.2,1.13,.49)
        for i in range(6):
            x,y=(i%3-1)*.68,1.41+.65*(i//3)
            pos=(x,y,.116)
            c.rotate(box('parchment' if i!=3 else 'paper',pos,(.52,.55,.018)),.09*sin(i),Z,pos)
            rod('lacquer',(x+.13,y-.16,.13),(x+.13,y-.16,.15),.059)
            if not a.far:
                for j in range(3):
                    box('darkWood',(x-.03,y+.14-j*.067,.13),(.35-.045*j,.017,.009))
    elif k=='drawWell':
        turn('granite',(0,0,0),[(0,1.17),(.23,1.17),(.29,1.01),(.91,1.01),
                               (.96,1.12),(1.13,1.12),(1.13,.84),(.44,.84)],16)
        disc('water',(0,.51,0),.82,.11,16)
        for x in (-1,1):
            box('darkWood',(x,1.84,0),(.16,2.29,.24),.017)
        rod('wood',(-1.25,2.19,0),(1.31,2.19,0),.122)
        rod('thatch',(-.27,2.19,0),(.27,2.19,0),.167)
        rod('thatch',(0,2.19,.16),(0,.53,.16),.027)
        rod('iron',(1.31,2.19,0),(1.31,1.84,.14),.052)
        rod('wood',(1.31,1.84,.14),(1.59,1.84,.14),.052)
        a.roof('tile',(0,2.77,0),3.02,2.41,.91)
        turn('wood',(.81,1.13,.49),[(0,.22),(.44,.27),(.44,.22),(.07,.18)],10)
        c.arch('handle',(.81,1.54,.49),.53,.24,.037,.046,'iron',steps=5)
    elif k=='streetPlanter':
        box('granite',(0,.32,0),(2.64,.64,.97),.07)
        box('weatheredStone',(0,.62,0),(2.76,.16,1.08),.025)
        box('mud',(0,.71,0),(2.51,.09,.83))
        for i in range(7):
            x,z=(i-3)*.33,.14*cos(pi*i)
            c.canopy('leaves',(x,.94,z),.49,'leaf',cards=4 if a.far else 11,layers=3,seed=i)
            for j in range(1 if a.far else 3):
                turn(('velvet','paper','terracotta')[i%3],(x+.12*sin(j*2),1.03+.11*cos(i+j),z+.14*cos(j*2)),
                     [(0,.051),(.17,.12),(.23,.064)],6)
    elif k=='snowLantern':
        turn('granite',(0,0,0),[(0,.58),(.19,.58),(.37,.31),(1.21,.19),(1.38,.58),(1.52,.58)],8)
        box('light',(0,1.82,0),(.58,.66,.58))
        for x in (-.34,.34):
            for z in (-.34,.34):
                box('granite',(x,1.84,z),(.15,.73,.15),.016)
        turn('slate',(0,2.14,0),[(0,.99),(.14,.86),(.48,.31)],8)
        turn('snow',(0,2.23,0),[(0,.94),(.16,.81),(.47,.31),(.68,.14)],8)
        a.light((0,1.81,.29))
    elif k in ('awningReed','awningSilk'):
        reed=k=='awningReed'
        for x in (-1.71,1.71):
            rod('bamboo',(x,0,.78),(x,2.51,.78),.075)
            rod('darkWood',(x,2.43,.78),(x,3.16,-.81),.069)
        rod('cedarWood',(-2.11,2.43,.78),(2.11,2.43,.78),.085)
        for i in range(8):
            x=-1.75+.5*i
            pos=(x,2.81,0)
            mat='thatch' if reed else 'velvet' if i%2 else 'parchment'
            c.rotate(box(mat,pos,(.499,.088,1.99),.012),.411,X,pos)
            c.cloth('fringe',(x,2.24,.91),.5,.39,mat,folds=1 if a.far else 3,rows=2)
        if not reed:
            for x in (-1.67,1.67):
                a.lamp(x,2.07,1,.18)
    elif k.startswith('sign'):
        box('darkWood',(-.84,1.61,0),(.19,3.22,.21),.016)
        box('bronze',(0,3.01,0),(2.11,.16,.23),.018)
        rod('iron',(-.84,2.47,0),(-.36,3.01,0),.061)
        for x in (-.21,.62):
            rod('iron',(x,3,0),(x,2.44,0),.038)
        rod('brass',(.21,1.91,-.11),(.21,1.91,.11),.73,16)
        rod('lacquer' if k=='signSmith' else 'darkWood',(.21,1.91,-.13),(.21,1.91,.13),.65,16)
        for s in SIDES:
            z=.154*s
            if k=='signSmith':
                rod('wood',(-.11,1.51,z),(.47,2.21,z),.068)
                pos=(.39,2.09,z)
                c.rotate(box('brass',pos,(.71,.26,.086),.022),-.61,Z,pos)
            elif k=='signFish':
                c.mesh('fish',[(-.34,1.91,z),(.12,2.19,z),(.48,1.91,z),(.12,1.63,z),(.71,1.66,z),(.71,2.16,z)],
                       [(0,1,2,3),(2,4,5)],'brass',double_sided=True)
                rod('iron',(-.08,1.94,z),(-.08,1.94,z*1.2),.049)
            else:
                rod('brass',(.21,1.39,z),(.21,2.43,z),.034)
                for j in range(3):
                    for t in SIDES:
                        rod('leaf',(.21,1.59+.21*j,z),(.21+.31*t,1.84+.21*j,z),.094)
    else:
        raise KeyError(k)


def main():
    if '--check' in sys.argv:
        assets=json.loads((OUT/'manifest.json').read_bytes())['assets']
        assert all(OUT.name+'.'+k in assets for k in MARKET.split())
        return verify_regions(OUT,assets)
    if '--regions' in sys.argv:
        return regions(OUT,MARKET,market,MARKET_BACKUP)
    source = (SCENE/'city-kit-base.js').read_text(encoding='utf-8').split('export const cityPartDimensions')[1]
    nominal = {k:[float(v) for v in re.search(r'\b'+k+r'\s*:\s*\[([^]]+)\]',source)[1].split(',')]
               for k in PARTS}
    assert len(BUILD)==37 and set(PARTS)<=BUILD.keys()
    OUT.mkdir(parents=True,exist_ok=True)
    assets,failed = {},[]
    with TemporaryDirectory(dir=OUT) as tmp:
        staging = Path(tmp)
        for name in BUILD:
            try:
                asset,entry = produce(name,staging,nominal)
                assets[asset] = entry
            except Exception as error:
                import traceback
                traceback.print_exc()
                failed.append((name,str(error)))
        if failed:
            raise RuntimeError(f'Invalid street assets: {failed}')
        assert len(assets)==37 and len(assets['street.stringLights']['lights'])==8
        manifest = dict(version=1,kit='street',up='+Y',front='+Z',unit='m',assets=assets)
        target = staging/'manifest.json'
        target.write_bytes((json.dumps(manifest,indent=2,allow_nan=False)+'\n').encode())
        paths = [staging/v['file'] for v in assets.values()]+[target]
        total = sum(f.stat().st_size for f in paths)
        assert total<=4000000,total
        for file in paths:
            file.replace(OUT/file.name)
        print('Street OK',len(assets),'GLBs',total,'bytes incl. manifest',
              sum(len(v['lights']) for v in assets.values()),'lights',
              sum(len(v['pivots']) for v in assets.values()),'pivots',flush=True)


    regions(OUT,MARKET,market,MARKET_BACKUP)


if __name__ == '__main__':
    main()

