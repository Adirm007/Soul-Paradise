"""A1F · Local metres, front +Z. Run Blender background with --python this file.
Append -- --check for readback only. The registry merge belongs to A5.
"""
from hashlib import sha256
import json
from math import cos, sin, pi, tau
from pathlib import Path
import struct
import sys

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy
import common as c

ROOT = HERE.parents[1]
OUT = ROOT / 'web/world/scene-assets/models/arch/v4_facades'
MANIFEST = HERE / 'v4_manifests/arch_facades.json'
SOURCE = ROOT / 'docs/v4-map-overhaul/design-spec/data/assets.v4.json'
SIDES = (-1, 1)
IRON, WOOD, GOLD, STONE = 'castIron', 'timberFrame', 'brass', 'copingStone'


def block(m, x, y, z, w, h, d, bevel=0):
    return c.box(m, (x, y, z), (w, h, d), m, bevel, 1)


def rod(m, a, b, r, n=6):
    return c.beam(m, a, b, r, m, n)


def bar(m, z, x, y, u, v, t, d=None):
    return c.trim(m, [(x, y, z), (u, v, z)], t, d or t, m)


def turn(m, x, y, z, profile, n=8):
    return c.lathe(m, (x, y, z), profile, m, n)


def sweep(m, outline, start, end, axis='z'):
    """Extrude a continuous profile including its soffit. Plane XY, YZ or ZX."""
    area = sum(a*d-b*f for (a,b),(f,d) in zip(outline, outline[1:]+outline[:1]))
    if area < 0:
        outline = outline[::-1]
    n = len(outline)
    verts = [(u,v,s) if axis == 'z' else (s,u,v) if axis == 'x' else (v,s,u)
             for s in (start,end) for u,v in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    for i in range(n):
        j = (i+1)%n
        faces.append((i,j,j+n,i+n))
    return c.mesh(m, verts, faces, m)


def vault(m, x, y, span, rise, top, z0, z1, count):
    line = [(x-span*.5*cos(pi*i/count), y+rise*sin(pi*i/count)) for i in range(count+1)]
    sweep(m, line+[(x+span*.5,top),(x-span*.5,top)], z0,z1)


def arch(m, x, y, z, span, rise, t, depth, steps=6):
    c.arch(m, (x,y,z), span,rise,t,depth,m,steps=steps)


def panes(x,y,z,w,h,frame=WOOD,glass='glass',cols=3,rows=3,cap=True):
    block('darkWood',x,y,z-.035,w+.06,h+.06,.095)
    block(glass,x,y,z+.016,w,h,.028)
    c.lattice('mullion',(x,y,z+.057),w+.036,h+.036,.068,frame,
              cols=cols,rows=rows,bar=.048,bevel=0)
    if cap:
        block(frame,x,y+h*.5+.075,z+.03,w+.19,.12,.18)
        block(STONE,x,y-h*.5-.078,z+.047,w+.24,.13,.23)


def door(x,w,m,frame,top=2.34,z=-.44):
    block(frame,x,top/2,z,w+.23,top,.18)
    for s in SIDES:
        u = x+s*w*.252
        block(m,u,top*.49,z+.1,w*.49,top*.98,.072)
        for y in (.24,.72):
            block(frame,u,top*y,z+.139,w*.37,top*.36,.04)
            block(m,u,top*y,z+.167,w*.316,top*.32,.03)
        block(GOLD,x+s*.09,1.07,z+.21,.061,.19,.071)
        block(frame,x+s*(w/2+.09),top/2,z+.103,.115,top,.203)
    block(frame,x,top,z+.084,w+.44,.15,.26,.018)


def fan(x,y,z,r,m,n=7):
    segments=8 if r<.65 else 14
    line=[(x+r*cos(i*pi/segments),y+r*.63*sin(i*pi/segments)) for i in range(segments+1)]
    sweep('stainedAmber',line,z-.07,z)
    arch(m,x,y,z+.015,r*2,r*.63,.096,.12,segments//2)
    for j in range(1,n):
        a=j*pi/n
        bar(m,z+.041,x,y,x+r*cos(a),y+.63*r*sin(a),.036)


def light(lights, x,y,z,kind='wall'):
    color,distance,power,pool = {
        'wall':('#ffdfa0',4.8,1.4,2.1),'cold':('#8fd6ff',6.4,1.2,2.4),
        'furnace':('#ff8a3a',6.4,2.2,2.8)
    }[kind]
    point=[x,y,z]
    lights.append(dict(point=point,at=point,kind=kind,color=color,
                       distance=distance,intensity=power,pool=pool))


def lantern(lights,x,gas=False):
    m='verdigrisCopper' if gas else IRON
    block(m,x,2.62,-.36,.093,.1,.56)
    rod(m,(x,2.22,-.54),(x,2.61,-.17),.042)
    turn(m,x,2.18,-.192,[(0,.192),(.094,.112),(.134,.038),(.45,.038)])
    turn('light',x,1.74,-.192,[(0,.084),(.08,.13),(.42,.164)],6)
    turn(m,x,1.56,-.192,[(0,.04),(.14,.096),(.19,.146)])
    for i in range(6):
        a=tau*i/6
        rod(m,(x+.112*cos(a),1.73,-.192+.112*sin(a)),
            (x+.164*cos(a),2.19,-.192+.164*sin(a)),.016,4)
    light(lights,x,1.98,-.015)


def rail(w,m,y=.13,z=-.076,ornate=False):
    block(m,0,y+.904,z,w,.092,.124)
    block(m,0,y+.094,z,w,.088,.1)
    n=int(w/.316)
    for j in range(n+1):
        x=(w-.12)*(j/n-.5)
        if ornate and j%2==0:
            turn(m,x,y,z,[(0,.06),(.18,.06),(.41,.031),(.59,.074),(.83,.04),(.91,.056)],6)
        else:
            block(m,x,y+.46,z,.05,.89,.056)


def facade(v,w,h,d,lights,mount):
    half=w*.5
    if v in ('arcade','loggia'):
        # Open faces with a continuous inner reveal, usable against a setback.
        count=round(w/1.5) if v=='loggia' else (1 if w<5 else 2)
        pitch=(w-.34)/count
        for i in range(count+1):
            x=(i-count*.5)*pitch
            turn('marble',x,0,-.29,[(0,.166),(.17,.166),(.31,.111),
                (2.02,.096),(2.14,.162),(2.25,.162)],7)
            block(STONE,x,2.26,-.3,.34,.18,.52)
            if i<count:
                span=pitch-.2
                vault('brick',x+pitch*.5,2.25,span,.65,3.08,-d,-.09,10)
                arch(STONE,x+pitch*.5,2.25,-.103,span+.08,.65,.14,.18)
                block(STONE,x+pitch*.5,2.9,-.11,.19,.31,.22)
            block('brick',x,2.65,-.32,.204,.8,.54)
        if v=='loggia':
            rail(w-.2,'bronze',.0)
    else:
        block('plasterLime',0,h*.5,-.515,w,h,.17)
        block('brick',0,.195,-.393,w,.39,.13)
        block(STONE,0,.41,-.39,w,.085,.185)
        for s in SIDES:
            block(WOOD,s*(half-.114),1.6,-.38,.204,3.2,.2)
        if v=='shopfront':
            x=-half+.86
            door(x,1.03,'wood',WOOD,2.32,-.386)
            panes(.775,1.475,-.339,w-2.05,1.57,WOOD,'glass',round(w),2)
            block(WOOD,.775,.57,-.218,w-1.74,.116,.364)
            block('lacquer',0,2.65,-.284,w-.37,.355,.21)
            n=int(w/.34)
            for i in range(n):
                u=(i+.5)*w/n-half
                sweep('canvas' if i%2 else 'brocade',
                      [(2.48,-.36),(2.26,-.018),(2.12,-.018),(2.17,-.087),(2.43,-.39)],
                      u-w/(2*n),u+w/(2*n),'x')
        elif v=='door':
            door(0,1.39,'wood',WOOD,2.25,-.353)
            fan(0,2.34,-.276,.89,WOOD)
            if w>3:
                for s in SIDES:
                    panes(s*half*.671,1.59,-.347,half*.41,1.61,IRON,'frostedGlass',2,4)
            else:
                for s in SIDES:
                    block('stone',s*1.06,1.26,-.285,.16,2.52,.18)
        elif v=='window2':
            for s in SIDES:
                x=s*w*.213
                panes(x,1.56,-.33,w*.294,1.55,WOOD,'stainedGlass',2,4)
                fan(x,2.44,-.291,w*.154,WOOD,4)
                for j in SIDES:
                    block('cedarWood',x+j*w*.175,1.54,-.285,w*.048,1.62,.1)
        elif v=='bayWindow':
            r=w*.281
            for y in (.636,2.64):
                sweep('slate' if y>1 else WOOD,[(-.411,-r-.421),(-.032,-r),
                      (-.032,r),(-.411,r+.421)],y-.112,y+.112,'y')
            panes(0,1.64,-.114,r*2,1.8,WOOD,'glass',int(w)+1,3,False)
            for s in SIDES:

                pane=block('glass',s*(r+.186),1.64,-.251,.54,1.806,.055)
                c.rotate(pane,s*pi/4,pivot=(s*(r+.186),1.64,-.251))
                block(WOOD,s*r,1.64,-.067,.101,1.91,.112)
                block(WOOD,s*(r+.36),1.64,-.408,.091,1.94,.115)
                rod(WOOD,(s*r,.111,-.419),(s*r,.61,-.122),.087)
        elif v=='balcony':
            panes(0,1.414,-.339,w*.58,2.345,WOOD,'frostedGlass',int(w)+1,4)
            block(STONE,0,.113,-.3,w,.225,.6)
            rail(w-.093,IRON,.227,ornate=True)
            for s in SIDES:
                block(IRON,s*(half-.102),1.127,-.23,.09,.085,.385)
        elif v=='jetty':
            block('cedarWood',0,2.02,-.272,w,1.956,.31)
            for j in range(int(w)+1):
                x=(w-.193)*(j/int(w)-.5)
                block(WOOD,x,1.067,-.23,.169,.198,.447)
                rod(WOOD,(x,.51,-.441),(x,1,-.098),.078,4)
            for i in range(3):
                panes((i-1)*w*.29,2.04,-.144,w*.235,1.2,WOOD,'washiPanel',3,2,False)
            block(WOOD,0,1.26,-.088,w,.14,.17)
        else:
            raise KeyError(v)
    block(WOOD,0,h-.194,-.35,w,.16,.46)
    block('slateRoof',0,h-.066,-d/2,w,.132,d,.021)


PALETTES = {
    'alden': ('aldenLoessWall','aldenPlinth','aldenRoofOchre','marble'),
    'ashport': ('ashportTarGranite','ashportBarnacle','ashportRoofZinc',WOOD),
    'velk': ('velkIceBrick','granite','velkRoofSnow','velkRedLacquer'),
    'kalmor': ('kalmorBasaltCol','kalmorSlagFoot','kalmorRoofIron','rivetSteel'),
    'sylvane': ('sylvaneCarvedCedar','sylvaneMossFoot','sylvaneRoofBark','rootBark'),
    'blackwell': ('blackwellShale','blackwellDampFoot','blackwellRoofSlate',IRON),
    'mornhall': ('mornhallCutRock','mornhallOreVein','mornhallRoofCage','basalt'),
    'yoimi': ('washiPanel','yoimiIshigaki','yoimiBlackTile','lacquerRed'),
}


def regional(v,w,h,d,lights,mount):
    city=next(k for k in PALETTES if v.startswith(k))
    wall,foot,roof,m=PALETTES[city]
    k=v[len(city):]
    if k=='BrickWestern':
        wall,m='yoimiRedBrick',STONE
    block(wall,0,h/2,-.683,w,h,.234)
    block(foot,0,.21,-.503,w,.42,.2)
    block(m,0,3.131,-.469,w,.178,.432)
    block(roof,0,3.31,-.4,w,.18,.8,.028)
    for s in SIDES:
        x=2.077*s
        block(m,x,1.72,-.49,.208,2.84,.265)
        block(foot,x,.269,-.388,.334,.538,.379)
        block(m,x,2.962,-.358,.331,.144,.462)

    def pair(width=1.34,glass='glass',y=1.62,height=1.64):
        for s in SIDES:
            panes(.982*s,y,-.49,width,height,m,glass,3,3)

    def portal(r=1.366,t=.196):
        arch(m,0,2.011,-.294,r*2,.9,t,.359,9)
        for s in SIDES:
            block(m,r*s,1.052,-.294,t,2.104,.359)
            block(foot,r*s,2.004,-.311,t+.153,.198,.471)
        block(foot,0,2.919,-.25,.328,.36,.425,.027)

    if k=='SunArch':
        panes(0,1.287,-.48,2.39,1.399,GOLD,'stainedAmber',5,2)
        fan(0,2.082,-.368,1.196,GOLD,12)
        portal()
        rod('gold',(0,2.086,-.331),(0,2.086,-.184),.29,14)
        for s in SIDES:
            for j in range(4):
                block(STONE,s*1.737,.714+j*.566,-.474,.161,.31,.169)
    elif k=='MillLoft':
        for s in SIDES:
            bar(WOOD,-.418,0,.42,s*1.89,2.998,.147)
            panes(s*1.26,2.162,-.393,.79,1.06,WOOD,'daylight',2,2)
        door(0,1.3,'boardwalk',WOOD,1.784)
        for s in SIDES:
            bar(WOOD,-.18,s*.638,.132,-s*.638,1.64,.091)
        block(WOOD,0,2.953,-.317,.164,.157,.623)
        rod('bronze',(-.118,2.67,-.21),(.118,2.67,-.21),.201,12)
        for z in (-.409,-.046):
            rod('ropeHemp',(0,2.68,z),(0,1.911,z),.025)
    elif k=='Colonnade':
        for j in range(3):
            panes((j-1)*1.24,1.664,-.506,.856,2.201,'bronze','stainedGlass',2,4)
        for i in range(4):
            turn(m,(i-1.5)*1.24,0,-.218,[(0,.211),(.219,.211),(.301,.157),
                (.401,.178),(.493,.137),(2.59,.103),(2.69,.191),(2.856,.211)],8)
        block('sandstone',0,2.942,-.32,4.3,.242,.599)
        for i in range(16):
            block(m,(i-7.5)*.25,2.795,-.089,.133,.145,.172)
    elif k=='RoseDoor':
        door(0,1.63,'lacquer',m,1.99)
        for r,z,mat in [(.592,-.453,m),(.501,-.346,'stainedGlass'),(.144,-.28,GOLD)]:
            rod(mat,(0,2.565,z),(0,2.565,z+.12),r,16)
        for i in range(10):
            a=tau*i/10
            bar(GOLD,-.206,0,2.565,.5*cos(a),2.565+.5*sin(a),.043)
        for s in SIDES:
            panes(s*1.549,1.5,-.458,.419,1.819,m,'stainedGlass',1,5)
    elif k=='TarWharf':
        for j in range(9):
            block(WOOD,0,.562+.269*j,-.494,3.98,.244,.229)
        for s in SIDES:
            x=s*1.64
            turn('boardwalk',x,0,-.225,[(0,.176),(2.892,.159),(2.967,.139)])
            for j in range(4):
                turn('ropeHemp',x,1.477+j*.08,-.225,[(0,.188),(.065,.188)])
            bar('wood',-.204,0,.474,x,2.667,.153)
        panes(0,1.871,-.334,1.734,.841,IRON,'frostedGlass',4,2)
        block('boardwalk',0,.29,-.227,4.452,.236,.452)
    elif k in ('IronLantern','GasLamp'):
        gas=k=='GasLamp'
        if gas:
            door(-.54,1.553,'darkWood',m,2.432)
            fan(-.54,2.482,-.373,.834,'verdigrisCopper')
            for i in range(6):
                block(STONE,1.414,.25+i*.44,-.456,.682,.393,.236)
        else:
            panes(.52,1.513,-.437,2.258,1.817,IRON,'glass',5,4)
            for x in (-1.48,-.888,1.814):
                block('rust',x,1.633,-.345,.136,2.874,.198)
                for j in range(5):
                    rod(IRON,(x,.57+j*.53,-.256),(x,.57+j*.53,-.213),.049)
        lantern(lights,1.36 if gas else -1.195,gas)
    elif k=='NetLoft':
        panes(0,1.915,-.463,3.269,1.574,WOOD,'daylight',6,2)
        for j in range(11):
            x=(j-5)*.346
            block(WOOD,x,.673,-.339,.303,.493,.216)
            for s in SIDES:
                u=x+.488*s
                if abs(u)<1.87:
                    rod('ropeHemp',(x,2.733,-.212),(u,1.226+.167*u*u,-.137),.022,5)
        for j in range(10):
            x=(j-4.5)*.346
            y=1.226+.167*x*x
            turn('wood' if j%3 else 'rust',x,y,-.134,[(-.074,.059),(0,.093),(.079,.064)],6)
        block(WOOD,0,2.736,-.293,3.906,.134,.292)
    elif k=='CustomsArch':
        door(0,2.196,'boardwalk',IRON,2.002)
        fan(0,2.018,-.43,1.18,IRON)
        portal(1.36,.301)
        for s in SIDES:
            for j in range(6):
                block('granite',s*1.663,.253+.456*j,-.319,.532,.411,.326)
            for y in (.459,1.531):
                block(IRON,s*.591,y,-.233,.857,.109,.064)
    elif k=='RedTimber':
        pair(1.139,'frostedGlass')
        for j in range(3):
            block(m,(j-1)*1.842,1.598,-.309,.231,3.166,.294)
            for y in (.325,2.613):
                block('copper',(j-1)*1.842,y,-.309,.275,.143,.338)
        for s in SIDES:
            bar(m,-.22,s*.074,2.325,s*1.731,2.994,.161)
        block('snow',0,2.895,-.258,3.864,.139,.431,.049)
    elif k=='CopperPipe':
        panes(-.684,1.599,-.449,1.878,1.437,m,'glass',4,2)
        for j,x in enumerate((.692,1.135,1.624)):
            y=.616+.959*j
            rod('copperPipe',(x,.061,-.248),(x,y,-.248),.111,10)
            rod('copperPipe',(x+.071,y,-.248),(-1.987,y,-.248) if j!=1 else (1.99,y,-.248),.108,10)
            for a in (.136,y-.108):
                turn('bronze',x,a,-.248,[(0,.15),(.101,.15)])
        block('velkFloorGrate',0,.121,-.282,4.311,.216,.561)
    elif k=='IceWindow':
        panes(0,1.623,-.483,3.43,1.927,'ice','frostedGlass',6,3)
        for s in SIDES:
            for i in range(3):
                x=(i-1)*1.125
                bar('frost',-.337,x-s*.556,.668,x+s*.556,2.558,.051)
        block('snow',0,2.777,-.34,3.932,.267,.498,.081)
        for i in range(15):
            turn('ice',(i-7)*.247,2.711,-.159,[(-.157-.07*(i*7%5),.009),(0,.078)],5)
    elif k=='WindDoor':
        door(0,1.703,m,'darkWood',2.487)
        for s in SIDES:
            panes(1.533*s,1.451,-.44,.44,1.832,m,'frostedGlass',1,5)
            block(m,s*1.122,1.477,-.331,.207,2.954,.589)
            bar('copper',-.212,s*.768,.439,s*.133,1.952,.096)
        block('snowRoof',0,2.825,-.351,2.783,.259,.69,.064)
    elif k=='BasaltBay':
        panes(0,1.745,-.484,2.666,1.464,m,'stainedAmber',5,2)
        for j in range(13):
            x=(j-6)*.297
            height=.449+.171*(j*3%4) if abs(x)<1.4 else 2.628+.163*(j%3)
            turn(wall,x,0,-.26,[(0,.178),(height-.12,.178),(height,.117)],6)
            turn('copper',x,height-.196,-.26,[(0,.185),(.052,.185)],6)
    elif k=='GlassKiln':
        portal(1.477,.29)
        panes(0,1.291,-.478,2.328,1.428,m,'stainedAmber',6,2)
        fan(0,2.05,-.429,1.182,'copperPipe',8)
        block('cinder',0,.53,-.29,2.827,.326,.56)
        for i in range(7):
            x=(i-3)*.304
            turn(('glass','stainedGlass','stainedAmber')[i%3],x,.694,-.16,
                 [(0,.098),(.212,.128),(.36,.056),(.422+.062*(i%3),.052)],7)
        light(lights,0,1.384,-.248,'furnace')
    elif k=='IronArcade':
        for i in range(3):
            x=(i-1)*1.27
            panes(x,1.296,-.459,.934,1.711,m,'glass',2,3)
            fan(x,2.211,-.422,.533,IRON,4)
            arch(IRON,x,2.19,-.194,1.28,.636,.14,.213,4)
        for i in range(4):
            x=(i-1.5)*1.27
            block(m,x,1.123,-.231,.139,2.246,.296)
            for y in (.241,2.179):
                block('copper',x,y,-.214,.272,.241,.369)
    elif k=='SmokeDoor':
        door(0,1.945,IRON,'rust')
        for i in range(5):
            block(m,0,2.495+.11*i,-.338,2.826,.066,.272)
        for s in SIDES:
            x=s*1.594
            turn(IRON,x,0,-.315,[(0,.242),(.61,.242),(.816,.168),(3.193,.168)])
            for y in (.31,.89,2.427,2.988):
                turn(m,x,y,-.315,[(0,.217),(.11,.217)])
            for j in range(3):
                block(m,s*.493,.495+.669*j,-.209,.926,.121,.098)

    elif k=='CarvedRail':
        pair(1.512,'washiPanel')
        block('cedarWood',0,.125,-.322,w,.25,.639)
        rail(4.229,'sylvaneCarvedCedar',.259,ornate=True)
        for j in range(6):
            arch(m,(j-2.5)*.62,2.646,-.32,.623,.319,.096,.27,3)
    elif k=='HangHouse':
        block('cedarWood',0,1.848,-.388,3.559,1.646,.389)
        panes(0,1.988,-.194,2.891,1.133,m,'daylight',6,2,False)
        for s in SIDES:
            for y in (1.053,2.716):
                block(m,s*.927,y,-.295,1.918,.133,.555)
            rod('ropeHemp',(s*1.793,.781,-.114),(s*1.875,3.158,-.301),.061)
            rod('rootBark',(s*1.893,.264,-.5),(s*.456,1.067,-.12),.102)
            for j in range(3):
                turn('rattan',s*1.786,.943+.096*j,-.127,[(0,.097),(.065,.097)],6)
    elif k=='RootDoor':
        door(0,1.417,'cedarWood',WOOD)
        fan(0,2.377,-.422,.784,'wood')
        for s in SIDES:
            c.trim('taproot',[(s*x,y,-.288) for x,y in
                   ((1.75,.101),(1.161,.876),(1.098,1.93),(.787,2.612),(0,3.014))],
                   .268,.351,m)
            for j in range(3):
                rod(m,(s*1.164,1.113+j*.352,-.287),(s*(.79+.521*j),.069,-.351),.112,7)
                rod('bark',(s*1.13,1.55+j*.392,-.259),(s*1.964,2.053+.434*j,-.401),.078)
    elif k=='LeafScreen':
        panes(0,1.623,-.473,3.627,2.322,'bamboo','washiPanel',7,2)
        for j in range(5):
            x=(j-2)*.709
            bar(m,-.296,x-.193,.367,x+.204,2.972,.062)
            for i in range(5):
                u=x-.127+i*.066
                y=.67+i*.424
                s=(-1)**(i+j)
                sweep('leaf' if i%3 else 'moss',[(u,y),(u+.287*s,y+.101),
                      (u+.366*s,y+.407),(u+.082*s,y+.255)],-.304,-.226)
    elif k=='SlateBay':
        panes(0,1.662,-.226,1.748,1.883,m,'glass',3,4,False)
        for s in SIDES:
            panes(1.394*s,1.612,-.461,.792,1.666,m,'glass',2,3)
            block('brick',.967*s,1.383,-.333,.13,2.711,.489)
            bar(STONE,-.139,s*1.159,2.676,0,3.091,.11,.161)
        for j in range(3):
            block(roof,0,.206+.159*j,-.302,2.021+j*.063,.132,.501)
        block(STONE,0,.648,-.337,2.246,.129,.647)
        block(roof,0,2.642,-.318,2.367,.123,.574)
    elif k=='BookFront':
        door(1.211,1.068,'darkWood',m,2.357)
        panes(-.691,1.644,-.435,2.096,1.581,WOOD,'glass',4,2)
        for j in range(3):
            y=.408+j*.489
            block(WOOD,-.718,y,-.265,2.391,.087,.476)
            for i in range(7):
                height=.249+.051*((i+j*2)%4)
                block('bookSpines',-1.709+i*.321,y+.043+height/2,-.224,.294,height,.233)
        block('darkWood',0,2.779,-.404,3.842,.435,.354)
        for y in (2.627,2.922):
            block(GOLD,0,y,-.209,3.745,.046,.041)
    elif k=='VelvetDoor':
        door(0,1.682,'darkWood','bronze',2.517)
        for s in SIDES:
            c.cloth('portiere',(s*1.414,1.62,-.257),.797,2.393,'velvet',
                    folds=3,amplitude=.071,sag=.096,rows=5)
            block('gold',s*1.421,1.179,-.242,.735,.081,.296)
        c.cloth('swag',(0,2.886,-.226),3.792,.339,'velvet',folds=6,rows=3,sag=.235)
        block(GOLD,0,3.062,-.246,3.932,.086,.149)
    elif k=='StoneWindow':
        for i in range(3):
            x=(i-1)*1.192
            panes(x,1.619,-.49,.72,1.406,m,'frostedGlass',2,3)
            for s in SIDES:
                bar('granite',-.296,x+.551*s,2.413,x,2.927,.178,.411)
                block('granite',x+.479*s,1.603,-.298,.167,1.726,.416)
            block(foot,x,.777,-.273,1.173,.212,.498)
    elif k=='CageGate':
        block('soot',0,1.516,-.433,3.029,2.827,.186)
        for j in range(15):
            block(IRON,(j-7)*.211,1.453,-.271,.078,2.822,.137)
        for y in (.236,1.464,2.684):
            block('rivetSteel',0,y,-.224,3.537,.139,.207)
        for s in SIDES:
            bar('iron',-.088,s*1.451,.273,0,2.712,.089)
            block(m,1.714*s,1.536,-.317,.397,3.072,.491)
        block('bronze',0,1.417,-.123,.31,.364,.193)
    elif k=='OreFront':
        for i in range(7):
            x=(i-3)*.476
            height=1.184+(i*7%5)*.345
            turn(foot,x,0,-.301,[(0,.268),(height,.251),(height+.328,.051)],5)
            turn('crystal',x,height-.198,-.159,[(0,.124),(.266,.079),(.429,.012)],5)
        for s in SIDES:
            bar(WOOD,-.138,1.849*s,.099,1.494*s,2.788,.189)
        block(WOOD,0,2.822,-.216,3.967,.252,.405)
        light(lights,0,1.673,-.082,'cold')
    elif k=='BellArch':
        portal(1.467,.341)
        block('darkWood',0,2.416,-.397,2.823,.19,.276)
        for i in range(3):
            x=(i-1)*.746
            y=1.236+abs(i-1)*.38
            turn('bronze',x,y,-.292,[(0,.279),(.073,.285),(.175,.208),(.423,.173),(.536,.076)],10)
            rod(IRON,(x,y-.108,-.292),(x,2.393,-.292),.044)
            turn(GOLD,x,y,-.292,[(-.131,.072),(-.046,.083)])
        rail(2.781,IRON)
    elif k in ('Koshi','Noren','Engawa'):
        panes(0,1.637,-.466,3.764,2.455,WOOD,'washiPanel',19 if k=='Koshi' else 8,5)
        for i in (-1,0,1):
            block(WOOD,i*1.834,1.608,-.332,.102,2.974,.158)
        if k=='Koshi':
            for y in (.44,1.428,2.816):
                block(m,0,y,-.277,3.989,.107,.167)
            for j in range(15):
                block(WOOD,(j-7)*.251,3.021,-.272,.136,.131,.456)
        elif k=='Noren':
            rod('bamboo',(-2,2.87,-.187),(2,2.87,-.187),.047)
            for j in range(5):
                x=(j-2)*.724
                c.cloth('noren',(x,2.316,-.213),.695,1.063,'brocade' if j%2 else m,
                        folds=2,rows=3,sag=.04,amplitude=.041)
                rod('linen',(x,2.304,-.143),(x,2.304,-.089),.112,8)
        else:
            for j in range(17):
                block('cedarWood',(j-8)*.258,.408,-.381,.247,.107,.751)
            for j in range(5):
                block(WOOD,(j-2)*.97,.187,-.145,.157,.374,.177)
            block(m,0,.299,-.087,4.392,.106,.131)
            for s in SIDES:
                block('bamboo',s*1.911,1.792,-.098,.113,2.701,.122)
                rod(WOOD,(s*1.91,2.676,-.095),(s*1.91,3.177,-.482),.074)
    elif k=='BrickWestern':
        for i in (-1,0,1):
            x=1.219*i
            panes(x,1.431,-.467,.843,1.485,'wood','glass',2,3)
            fan(x,2.29,-.425,.444,WOOD,4)
            arch(m,x,2.263,-.341,1.023,.381,.127,.263,4)
            block(m,x,2.647,-.31,.172,.301,.341)
        for j in range(7):
            for s in SIDES:
                block(m,s*2.008,.513+j*.387,-.383,.327+.102*(j%2),.273,.302)
    else:
        raise KeyError(k)


def passage(v,w,h,d,lights,mount):
    # The small triple portal keeps its large center span and two side lights.
    r=w/2
    if v=='triple':
        gap=w*.43
        side=(w-gap-1.072)/2
        bays=[(0,gap,2.61,1.36)]+[(s*(r-.27-side/2),side,2.31,.58) for s in SIDES]
        piers=[(s*(r-.135),.27) for s in SIDES]+[(s*(gap/2+.133),.266) for s in SIDES]
    else:
        gap=w-({'single':1.22,'arcadeBay':.96,'embankment':1.68}[v])
        bays=[(0,gap,2.44 if v!='embankment' else 2.15,1.635)]
        piers=[(s*(w+gap)/4,(w-gap)/2) for s in SIDES]
    thick=v=='embankment'
    open_side=v=='arcadeBay'
    material='retainAshlar' if thick else 'brick'
    mount.update(axis='-Z',clearWidth=round(gap-.064,4),clearHeight=round(bays[0][2]-.05,3))
    for x,width in piers:
        if open_side:
            block(material,x,3.621,-3,width,2.402,5.62)
            for z in (-.481,-3,-5.519):
                block('marble',x,1.219,z,width*.7,2.438,.413)
                for y in (.156,2.304):
                    block(STONE,x,y,z,width,.312,.622)
        else:
            block(material,x,2.392,-3,width,4.784,5.62)
            for y in (.185,2.207):
                block('mortar',x,y,-3,width,.247,5.797)
            for s in SIDES:
                for j in range(5 if thick else 4):
                    block('stone' if j%2 else STONE,x,.284+j*.572,-3+2.797*s,
                          width,.548,.401)
    for x,span,y,rise in bays:
        vault(material,x,y,span,rise,4.782,-5.808,-.192,8 if span<1.6 else 14)
        for s in SIDES:
            z=-3+s*2.808
            t=.18 if v=='triple' else .342
            arch('stone',x,y,z,span+t*.72,rise+t*.36,t,.384,4 if span<1.6 else 7)
            block(STONE,x,y+rise+.145,z, min(span*.44,t*1.41),t*1.973,.384)
            if span>1.6:
                for j in range(1,8):
                    a=j*pi/8
                    bar('mortar',z+s*.178,x+span*.5*cos(a),y+rise*sin(a),
                        x+(span*.5+t*.89)*cos(a),y+(rise+t*.89)*sin(a),.035,.028)
        if v!='triple':
            for z in (-1.583,-3,-4.417):
                arch('mortar' if thick else STONE,x,y,z,span+.112,rise+.056,.159,.283,6)
                if thick:
                    for s in SIDES:
                        block('mortar',s*(span*.5+.046),y*.5,z,.149,y,.283)
    block('mortar',0,4.744,-3,w,.169,5.856)
    block(STONE,0,4.907,-3,w,.186,6,.027)
    if v=='single':
        for s in SIDES:
            for j in range(11):
                block('stone',(j-5)*(w-.389)/10,4.561,-3+s*2.846,.158,.187,.276)
    if thick:
        for s in SIDES:
            for j in SIDES:
                x=s*(r-.239)
                block('wetLine',x,.512,-3+2.708*j,.47,1.024,.56)
                block('granite',x,2.947,-3+2.703*j,.409,3.814,.538)


def frustum(m,x,z,y0,w0,d0,y1,w1,d1):
    verts=[(x+s*w*.5,y,z+t*d*.5) for w,d,y in ((w0,d0,y0),(w1,d1,y1))
           for s,t in ((-1,1),(1,1),(1,-1),(-1,-1))]
    c.mesh(m,verts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)


def roof(v,w,h,d,lights,mount):
    r=w/2
    mount.update(socket=[0,0,0],axis='X')
    block(WOOD,0,.102,0,w,.204,8,.022)
    for s in SIDES:
        block('cedarWood',0,.216,3.832*s,w,.129,.259)
    if v=='gable':
        sweep('plasterLime',[(.199,-3.819),(.199,3.819),(2.812,0)],-r+.196,r-.196,'x')
        for s in SIDES:
            sweep('clayRoofTile',[(.209,4*s),(.373,4*s),(2.937,0),(2.767,0)],-r,r,'x')
            for i in range(int(w/.368)):
                x=(i+.5)*w/int(w/.368)-r
                rod('terracotta',(x,.356,3.969*s),(x,2.926,0),.047,5)
            block(WOOD,s*(r-.195),1.486,0,.134,2.571,.135)
            for j in SIDES:
                rod(WOOD,(s*(r-.165),.265,3.572*j),(s*(r-.165),2.506,0),.093,4)
        block('terracotta',0,2.906,0,w,.188,.249)
    elif v in ('hip','mansard'):
        mansard=v=='mansard'
        if mansard:
            rows=[(.195,w,8),(2.338,w-1.546,6.454),(2.876,w-3.647,4.353)]
        else:
            rows=[(.193,w,8),(2.871,w*.39,.211)]
        for (y0,w0,d0),(y1,w1,d1) in zip(rows,rows[1:]):
            frustum('slateRoof',0,0,y0,w0,d0,y1,w1,d1)
            for s in SIDES:
                for t in SIDES:
                    rod('zincRoof',(s*(w0/2-.086),y0,t*(d0/2-.086)),
                        (s*w1/2,y1,t*d1/2),.081)
                n=int(w/1.37)
                for i in range(1,n):
                    f=i/n-.5
                    rod('zincRoof',(f*w0,y0,s*(d0/2-.04)),(f*w1,y1,s*d1/2),.032,4)
        block('zincRoof',0,2.931,0,rows[-1][1]+.128,.138,rows[-1][2]+.128)
        if mansard:
            for s in SIDES:
                block('verdigrisCopper',0,2.342,s*3.232,w-1.357,.111,.169)
                n=int(w/3)
                for i in range(n):
                    x=(i+.5)*w/n-r
                    block(WOOD,x,1.391,s*3.363,1.352,1.473,1.066)
                    block('glass',x,1.376,s*3.921,1.149,1.214,.066)
                    block('zincRoof',x,1.376,s*3.957,.071,1.241,.077)
                    sweep('zincRoof',[(x-.793,2.083),(x+.793,2.083),(x,2.521)],
                          min(3*s,4*s),max(3*s,4*s))
        else:
            for i in range(1,8):
                t=i/8
                frustum('cedarShingle',0,0,.193+2.678*t,w*(1-.61*t)+.112,
                        8-7.789*t+.112,.193+2.678*t+.071,w*(1-.61*t)-.067,8-7.789*t-.067)
    elif v=='irimoya':
        frustum('yoimiBlackTile',0,0,.199,w,8,1.462,w-2.697,4.163)
        sweep('plasterLime',[(1.361,-2.017),(1.361,2.017),(2.79,0)],-r+1.367,r-1.367,'x')
        for s in SIDES:
            sweep('yoimiBlackTile',[(1.269,s*2.37),(1.436,s*2.37),(2.941,0),(2.763,0)],
                  -r+1.024,r-1.024,'x')
            for i in range(4):
                f=i/4
                x=(r-1.366)*s
                block('lacquerRed',x,1.536+i*.242,0,.157,.093,(1-f)*3.68)
            for t in SIDES:
                rod('slate',(s*(r-.092),.258,t*3.912),(s*(r-1.361),1.5,t*2.045),.088,8)
                rod('slate',(s*(r-1.097),1.425,t*2.308),(s*(r-1.097),2.876,0),.086)
            path=[(f*r,.291+.446*f**6,s*3.911) for f in [i*.122 for i in range(-8,9)]]
            c.trim('swept eave',path,.132,.162,'yoimiBlackTile')
            for i in range(13):
                f=(i-6)/6
                rod('slate',(f*(r-.145),.249,3.924*s),(f*(r-1.435),1.425,2.032*s),.046,5)
        block('yoimiBlackTile',0,2.896,0,w-1.718,.208,.274)
    elif v=='shed':
        sweep('boardwalk',[(.196,3.789),(.196,-3.796),(2.749,-3.796)],-r+.112,r-.112,'x')
        sweep('zincRoof',[(.167,4),(.31,4),(2.916,-4),(2.773,-4)],-r,r,'x')
        n=int(w/.441)
        for i in range(n):
            x=(i+.5)*w/n-r
            rod('verdigrisCopper',(x,.317,3.95),(x,2.901,-3.946),.046,4)
        block('zincRoof',0,2.912,-3.882,w,.176,.236)
        for i in range(int(w/2)):
            x=(i+.5)*w/int(w/2)-r
            block('frostedGlass',x,1.897,-3.819,1.864,.98,.081)
            for s in SIDES:
                block(IRON,x+s*.76,1.821,-3.853,.074,1.591,.096)
        for s in SIDES:
            rod(WOOD,(-r+.077,.226,s*3.802),(r-.077,.226,s*3.802),.078)
    elif v=='flatTerrace':
        block('ceramicTile',0,.216,0,w-.131,.167,7.93)
        for s in SIDES:
            block('brick',0,.672,s*3.818,w-.096,.764,.269)
            block(STONE,0,1.105,s*3.818,w,.129,.364)
            block('brick',s*(r-.186),.672,0,.267,.764,7.399)
            block(STONE,s*(r-.186),1.105,0,.356,.129,7.402)
            for t in SIDES:
                block('sandstone',s*(r-.307),.831,t*3.661,.582,1.137,.594)
        # Stair head and a shaded roof garden.
        block('plasterLime',-r+1.97,1.5,-1.733,2.517,2.417,2.517)
        door(-r+1.97,1.138,'cedarWood',WOOD,2.487,-.431)
        block('clayRoofTile',-r+1.97,2.807,-1.733,2.916,.239,2.974)
        for x in (-r+.752,r-.752):
            for z in (1.16,3.123):
                block(WOOD,x,1.566,z,.134,2.592,.137)
            block(WOOD,x,2.789,2.157,.166,.161,2.577)
        for j in range(10):
            block('cedarWood',0,2.935,1.06+j*.244,w-.71,.13,.138)
    elif v=='dome':
        frustum('slateRoof',0,0,.175,w,8,.577,w-.53,7.47)
        r0=min(r-.344,3.654)
        profile=[(.467,r0),(.831,r0),(.946,r0*.953),(1.624,r0*.84),
                 (2.133,r0*.59),(2.462,r0*.277),(2.523,r0*.079)]
        turn('verdigrisCopper',0,0,0,profile,24)
        turn('bronze',0,0,0,[(.741,r0+.074),(.896,r0+.074)],24)
        for i in range(12):
            a=i*tau/12
            for (y,p),(yy,q) in zip(profile[2:],profile[3:]):
                rod(GOLD,(p*cos(a),y,p*sin(a)),(q*cos(a),yy,q*sin(a)),.052,4)
        turn('gold',0,0,0,[(2.454,.349),(2.569,.349),(2.706,.134),(2.784,.189),(3,.033)],10)
    elif v=='sawtooth':
        n=int(w/3)
        for j in range(n):
            x=-r+j*3
            sweep('brick',[(x,.189),(x+2.919,.189),(x+2.919,2.83)],-3.828,3.828)
            bar('zincRoof',0,x+.064,.287,x+2.901,2.938,.161,8)
            block('frostedGlass',x+2.937,1.735,0,.086,2.212,7.629)
            block(IRON,x+2.92,2.927,0,.154,.146,7.992)
            for i in range(9):
                block(IRON,x+2.936,1.497,(i-4)*.949,.118,2.816,.094)
                bar('rivetSteel',(i-4)*.949,x+.064,.339,x+2.923,2.916,.133,.086)
    else:
        raise KeyError(v)


# Deck heights use the bottom of the structure as Y=0. Low-detail meshes
# retain both traversable levels and the full vault profile through the depth.
DECKS = {
    'covered':(.69,4.66), 'threeArch':(2.84,5.16), 'steelCurtain':(.92,4.68),
    'towerGate':(.638,3.46), 'rowhouseDeck':(.672,2.39), 'doubleDeck':(3.012,4.92),
    'suspension':(.787,4.68), 'marketTimber':(.836,2.776), 'fiveArchOld':(2.94,5.07),
    'truss':(1.149,4.754), 'footArch':(2.971,4.851), 'zigzagPlank':(2.86,2.291)
}


def stone_span(v,L,y,far):
    n={'threeArch':3,'fiveArchOld':5,'footArch':1}[v]
    pier=.47 if n==5 else .724
    pitch=(L-pier)/n
    skin='weatheredStone' if n==5 else 'brick' if n==3 else 'blackwellShale'
    for i in range(n+1):
        x=pier/2+pitch*i
        block(skin,x,(y-.21)/2,0,pier,y-.21,5.61)
        if not far:
            block('wetLine',x,.188,0,pier,.376,5.995)
            block('granite',x,.466,0,pier,.197,5.885)
            for s in SIDES:
                z=2.813*s
                block('stone',x,y-.493,z,pier*.816,.489,.31,.022)
                block(STONE,x,.766,z,pier*.92,.221,.312)
        if i==n:
            continue
        u=x+pitch/2
        span=pitch-pier
        rise=y-1.307
        vault(skin,u,.596,span,rise,y-.193,-2.795,2.795,8 if far else 20)
        if far:
            continue
        for s in SIDES:
            z=s*2.812
            arch('stone',u,.596,z,span+.191,rise+.112,.239,.269,10)
            block(STONE,u,y-.536,z,.312,.538,.352,.023)
            # Joints on the voussoirs follow the ellipse even for short bays.
            joints=10 if n>1 else 20
            for j in range(1,joints):
                a=pi*j/joints
                bar('mortar',z+s*.132,u+span/2*cos(a),.596+rise*sin(a),
                    u+(span/2+.202)*cos(a),.596+(rise+.218)*sin(a),.037,.032)
        arch('mortar',u,.596,0,span+.096,rise+.081,.187,.376,10)


def girders(L,y,far,m,center=0):
    for z in (-2.497,0,2.497):
        block(m,L/2,(y-.186)/2,z+center,L,y-.186,.219)
        if not far:
            block(m,L/2,.049,z+center,L,.098,.371)
            block(m,L/2,y-.242,z+center,L,.109,.385)
    n=int(L/2)
    for i in range(n+1):
        x=.164+i*(L-.328)/n
        if i in (0,n) or not far:
            block(m,x,(y-.158)*.46,center,.247,(y-.158)*.92,5.838)
        if not far and i<n:
            for s in SIDES:
                z=2.747*s
                bar(m,z,x,.109,x+(L-.328)/n,y-.298,.112,.169)
                block('bronze',x,.259,z+s*.089,.181,.221,.113)


def guardrails(v,L,y,far,m):
    masonry=v in ('threeArch','fiveArchOld')
    top=min(4,y+1.063)
    if masonry or v in ('footArch','doubleDeck'):
        top=4
    n=int(L/3)
    for s in SIDES:
        z=2.77*s
        block(STONE if masonry else m,L/2,top-.074,z,L,.148,.246)
        block(m,L/2,y+.108,z,L,.216,.229)
        for j in range(n+1):
            x=.186+(L-.372)*j/n
            block(m,x,(top+y)/2,z,.282,top-y,.284)
            if not far:
                block(STONE if masonry else GOLD,x,top-.131,z,.362,.129,.376,.019)
                block('granite' if masonry else m,x,y+.224,z,.352,.359,.365,.017)
        if not far:
            count=n*(6 if masonry else 4)
            for j in range(count):
                x=.293+(L-.586)*(j+.5)/count
                if masonry:
                    turn('stone',x,y,z,[(.188,.098),(.289,.082),(.491,.043),
                         (.683,.096),(top-y-.139,.06)],6)
                else:
                    block(m,x,(top+y)*.5,z,.061,top-y-.209,.073)
                    if v in ('footArch','covered','doubleDeck'):
                        end=x+(L-.586)/count*.473
                        bar(m,z,x,y+.188,end,top-.113,.049,.063)


def shop_bridge(v,L,y,far):
    shops=v=='rowhouseDeck'
    for s in SIDES:
        n=int(L/3)
        for i in range(n):
            x=1.5+3*i
            side=i+(s>0)
            if shops:
                ridge=4 if side%3==0 else 3.679
                mat=('brick','plasterLime','blackwellShale')[side%3]
                block(mat,x,(y+ridge-.671)/2,2.093*s,2.987,ridge-y-.671,1.512)
                sweep('slateRoof',[(x-1.5,ridge-.681),(x+1.5,ridge-.681),(x,ridge)],
                      min(1.219*s,3*s),max(1.219*s,3*s))
                if far:
                    continue
                for f in SIDES:
                    z=2.093*s+f*.777
                    block(WOOD,x,3.019 if ridge==4 else 2.801,z,2.957,.147,.111)
                    if f==s:
                        block('glass',x,2.157,z,1.762,.958,.049)
                        for dx in (-.888,0,.888):
                            block(WOOD,x+dx,2.157,z+f*.034,.078,1.149,.091)
                        for k in SIDES:
                            block(WOOD,x,2.157+.501*k,z+f*.035,1.948,.091,.116)
                    else:
                        block('lacquer' if side%2 else WOOD,x-.847,y+1.039,z,.849,2.072,.082)
                        block('stainedAmber',x+.453,2.143,z,1.478,.916,.071)
                        block(WOOD,x+.453,1.601,z,1.596,.129,.201)
                        block(WOOD,x+.453,2.148,z+f*.045,.066,.977,.077)
                for t in SIDES:
                    block(WOOD,x+t*1.392,(y+ridge-.62)/2,1.358*s,.151,ridge-y-.62,.177)
            else:
                # Stagger vendors to leave landings and sight lines at the ends.
                if side%3==2:
                    continue
                mat=('canvas','brocade','linen','velvet')[side%4]
                block('boardwalk',x,1.279,2.347*s,2.672,.886,1.209)
                block('wood',x,1.789,2.225*s,2.814,.141,1.519)
                for t in SIDES:
                    block(WOOD,x+1.293*t,2.41,2.726*s,.123,3.18,.132)
                sweep(mat,[(4,2.998*s),(3.403,1.426*s),(3.136,1.426*s),
                      (3.259,1.51*s),(3.852,2.998*s)],x-1.455,x+1.455,'x')
                if far:
                    continue
                for t in SIDES:
                    rod('wood',(x+1.296*t,2.618,2.727*s),(x+1.296*t,3.408,1.547*s),.068)
                for j in range(6):
                    u=x-.995+.394*j
                    block('linen',u,3.284,1.429*s,.142,.262,.055)
                    turn(('terracotta','glazedTile','brass')[(side+j)%3],u,1.852,1.873*s,
                         [(0,.124),(.218,.176),(.318+.062*(j%3),.078)],7)


def timber_bend(L,y,far,mount):
    # Deck planks have a continuous backing. Even the inside of each bend
    # has a straight clear corridor centered on z=0.
    n=int(L/3)
    nodes=[(i*3, (0,.756,0,-.756)[i%4]) for i in range(n+1)]
    mount['centerline']=[[x,y,z] for x,z in nodes]
    for j,(x,z) in enumerate(nodes):
        px=max(.263,min(L-.263,x))
        for s in SIDES:
            turn(WOOD,px,0,z+1.787*s,[(0,.175),(y-.292,.151)],6 if far else 10)
            if not far:
                for h in (.289,y-.816):
                    turn('ropeHemp',px,h,z+1.787*s,[(0,.195),(.121,.195)])
                rod(WOOD,(px,.286,z+1.733*s),(px,y-.316,z-1.733*s),.106,6)
        block(WOOD,px,y-.368,z,.44,.319,4.488)
        if j==n:
            continue
        x1,z1=nodes[j+1]
        outline=[(z-2.169,x),(z+2.169,x),(z1+2.169,x1),(z1-2.169,x1)]
        sweep('boardwalk',outline,y-.243,y if far else y-.059,'y')
        for s in SIDES:
            for h,r in ((y-.291,.112),(3.914,.086)):
                rod(WOOD,(x+.031,h,z+s*2.013),(x1-.031,h,z1+s*2.013),r,4 if far else 8)
            for i in range(1 if far else 5):
                t=(i+.125)/5
                block(WOOD,x+3*t,y+.54,z+(z1-z)*t+s*2.013,.123,1.2,.147)
            if j==n-1:
                block(WOOD,L-.085,y+.54,z1+s*2.013,.123,1.2,.147)
            if not far:
                rod('ropeHemp',(x+.028,y+.511,z+s*2.013),(x1-.028,y+.511,z1+s*2.013),.037)
                rod(WOOD,(px,.963,z+1.792*s),((x+x1)/2,y-.276,(z+z1)/2+1.792*s),.094)
        if not far:
            for i in range(14):
                t=(i+.5)/14
                block('cedarWood' if i%3 else 'wood',x+3*t,y-.032,z+t*(z1-z),
                      .208,.064,4.337)


def bridge(v,L,h,d,lights,mount,far):
    y,width=DECKS[v]
    mount.update(deckY=y,axis='X',clearWidth=width,clearHeight=2.1)
    if v=='zigzagPlank':
        timber_bend(L,y,far,mount)
        return
    timber=v in ('covered','marketTimber','rowhouseDeck','suspension')
    stone=v in ('threeArch','fiveArchOld','footArch')
    m=WOOD if timber else IRON
    paving='boardwalk' if timber else 'wetCobble' if stone else 'velkFloorGrate'
    block(paving,L/2,y-.112,0,L,.224,6)
    if stone:
        stone_span(v,L,y,far)
    elif v=='doubleDeck':
        mount.update(lowerDeckY=.414,lowerClearHeight=2.272)
        block('stone',L/2,.207,0,L,.414,6)
        for s in SIDES:
            z=2.783*s
            block('iron',L/2,1.421,z,L,.132,.176)
            block('rivetSteel',L/2,2.747,z,L,.122,.267)
            for i in range(int(L/3)+1):
                x=.169+(L-.338)*i/(L/3)
                block(IRON,x,1.581,z,.236,2.655,.301)
                if not far:
                    block('rust',x,2.593,z,.327,.338,.399)
                    if i:
                        bar(IRON,z,x-2.892,.424,x,2.693,.116)
                        bar(IRON,z,x-2.892,2.693,x,.424,.116)
                    block(IRON,x,2.748,0,.244,.124,5.548)
    else:
        girders(L,y,far,m)
    if not far:
        for s in SIDES:
            z=2.968*s
            block(STONE if stone else m,L/2,y-.186,z,L,.165,.062)
            for j in range(int(L/1.5)):
                x=.75+j*1.5
                block('stone' if stone else m,x,y-.274,s*2.836,.283,.328,.311,.029)
                rod('bronze',(x,y-.291,s*2.951),(x,y-.291,s*2.997),.076,8)
        if timber:
            for i in range(int(L*3)):
                block('darkWood',(i+.5)/3,y-.0005,0,.015,.002,5.694)
    if v!='rowhouseDeck':
        guardrails(v,L,y,far,'stone' if v in ('threeArch','fiveArchOld') else m)
    if v in ('marketTimber','rowhouseDeck'):
        shop_bridge(v,L,y,far)
    elif v=='covered':
        for s in SIDES:
            sweep('cedarShingle',[(3.138,3*s),(3.276,3*s),(4,0),(3.854,0)],0,L,'x')
            block(WOOD,L/2,3.173,s*2.68,L,.202,.304)
            for j in range(int(L/3)+1):
                x=.171+(L-.342)*j/(L/3)
                block(WOOD,x,1.981,s*2.68,.225,2.603,.262)
                if not far:
                    block('lacquer',x,2.913,2.68*s,.312,.213,.364)
                    for t in SIDES:
                        if 0<x+t*.87<L:
                            bar(WOOD,2.68*s,x,2.308,x+t*.87,3.122,.139)
                    rod(WOOD,(x,3.198,s*2.866),(x,3.853,0),.104)
                    if s==1:
                        block(WOOD,x,3.183,0,.181,.15,5.61)
    elif v=='towerGate':
        for x in (1.216,L-1.216):
            block('brick',x,3.264,0,1.941,.597,5.767)
            for s in SIDES:
                z=s*2.369
                block('blackwellShale',x,2.026,z,2.082,2.903,1.219)
                frustum('slateRoof',x,z,3.431,2.423,1.262,4,.897,.512)
                if not far:
                    for a in (1.036,2.695,3.331):
                        block(STONE,x,a,z,2.317,.132,1.261,.024)
                    for t in SIDES:
                        block('stainedAmber',x+.656*t,2.164,z+s*.608,.294,.716,.036)
                        block('brick',x+t*.904,2.104,z+s*.578,.18,2.487,.082)
                        block(IRON,x+1.052*t,2.059,z,.067,1.053,.341)
            if not far:
                for i in range(9):
                    block('granite',x,3.714,(i-4)*.518,1.913,.328,.283)
                for t in SIDES:
                    for s in SIDES:
                        rod('stone',(x+t*.797,2.919,s*1.93),(x+t*.797,3.098,s*1.519),.166)
    elif v in ('suspension','steelCurtain'):
        cable=v=='suspension'
        n=int(L/1.5) if far else int(L/.6)
        for s in SIDES:
            z=s*2.58
            for x in (.427,L-.427):
                block(IRON,x,(y+4)/2,z,.348,4-y,.332)
                if not far:
                    for h in (y+.29,3.767):
                        block('copper',x,h,z,.477,.176,.471,.029)
            path=[]
            for j in range(n+1):
                f=j/n
                x=.428+(L-.856)*f
                h=1.976+1.854*(2*f-1)**2 if cable else 2.25+1.496*sin(pi*f)
                path.append((x,h,z))
                if j not in (0,n) and (not far or j%2==0):
                    if cable:
                        rod('iron',(x,y,z),(x,h,z),.037,5)
                    else:
                        block('rivetSteel',x,(h+y)*.5,z,.19,h-y,.14)
                        if not far:
                            block('bronze',x,h-.179,z,.213,.099,.18)
            c.trim('cable',path,.174 if cable else .271,.253,m)
            if not far and not cable:
                for i in range(int(L/3)):
                    bar(IRON,z+.088*s,.121+3*i,y+.332,2.879+3*i,2.171,.113)
    elif v=='truss':
        n=int(L/3)
        for s in SIDES:
            z=2.586*s
            block('rivetSteel',L/2,3.856,z,L,.288,.31)
            for j in range(n+1):
                x=.203+(L-.406)*j/n
                block(IRON,x,2.476,z,.169,2.911,.299)
                if j<n:
                    u=x+(L-.406)/n
                    bar(IRON,z,x,y if j%2 else 3.871,u,3.871 if j%2 else y,.224,.24)
                if not far:
                    for a in (1.329,3.724):
                        block('rust',x,a,s*2.761,.389,.371,.117,.031)
                        for t in SIDES:
                            rod('rivetSteel',(x+.102*t,a,z+s*.182),(x+.102*t,a,z+s*.266),.054)
                    if s==1:
                        block(IRON,x,3.786,0,.23,.129,5.194)
                        if j<n:
                            for t in SIDES:
                                rod(IRON,(x,3.799,t*2.504),(u,3.799,-t*2.504),.059)


FAMILIES = dict(facadeBay=(facade,'arch.gallery.t2'),
                facadeBayRegional=(regional,'arch.redBrick.t2'),
                roofModule=(roof,'arch.pitchedRoof.t2'),
                passageArch=(passage,'arch.stoneArchway.t2'),
                bridgeSpan=(bridge,'arch.archBridge.t2'))


def bounds_for(spec):
    w,h,d=spec['dims']
    if spec['anchor']=='span-start':
        return [[0,0,-d/2],[w,h,d/2]]
    if spec['anchor']=='socket':
        return [[-w/2,0,-d/2],[w/2,h,d/2]]
    return [[-w/2,0,-d],[w/2,h,0]]


def close(a,b):
    return all(abs(x-y)<.00002 for p,q in zip(a,b) for x,y in zip(p,q))


def bake(spec,far=False):
    bpy.data.batch_remove(list(bpy.data.objects)+list(bpy.data.meshes))
    family=spec['family']
    func,fallback=FAMILIES[family]
    lights,mount=[],{}
    func(spec['variant'],*spec['dims'],lights,mount,*([far] if func==bridge else []))
    filename=spec['lod1' if far else 'file']
    path=OUT/filename
    stats=c.export_glb(path,ground=False,max_bytes=1500000,name=spec['id'])
    bounds=bounds_for(spec)
    if not close(stats['bounds'],bounds):
        print('BOUNDS',filename,stats['bounds'],flush=True)
    count=stats['triangles']
    info=dict(file='v4_facades/'+filename,dimensions=spec['dims'],bounds=bounds,
              materials=stats['materials'],bytes=stats['bytes'],sha256=sha256(path.read_bytes()).hexdigest())
    if not far:
        info.update(part=None,tier=2,lights=lights,pivots=[],mount=mount,fallback=fallback,usedBy=[],
                    **{k:spec[k] for k in ('family','variant','size','anchor','walk','collider')})
    return info,count


def build(spec):
    row,n=bake(spec)
    row['triangles']={'lod0':n}
    if spec['lod1']:
        low,k=bake(spec,True)
        row.update(lod1=low)
        row['triangles']['lod1']=k
        if k>n*.4:
            print('RATIO',spec['id'],n,k,flush=True)
    elif n>1500:
        print('BUDGET',spec['id'],n,flush=True)
    return row


def lane_intersection(triangle,mount):
    """Clip actual triangles against the full declared clearance, on each deck."""
    axis=2 if mount['axis']=='X' else 0
    half=mount['clearWidth']/2
    if min(p[axis] for p in triangle)>=half or max(p[axis] for p in triangle)<=-half:
        return False
    floors=[mount.get('deckY',0)]
    if 'lowerDeckY' in mount:
        floors.append(mount['lowerDeckY'])
    for floor in floors:
        poly=triangle
        clearance=mount['lowerClearHeight'] if floor==mount.get('lowerDeckY') else mount['clearHeight']
        for i,limit,sign in ((1,floor+.002,1),(1,floor+clearance-1e-5,-1),(axis,-half,1),(axis,half,-1)):
            q=[]
            for a,b in zip(poly,poly[1:]+poly[:1]):
                u=(a[i]-limit)*sign
                v=(b[i]-limit)*sign
                if u>0:
                    q.append(a)
                if (u>0)!=(v>0):
                    q.append(tuple(x+(y-x)*u/(u-v) for x,y in zip(a,b)))
            poly=q
            if not poly:
                break
        if poly:
            return True
    return False


def readback(spec,meta,key):
    far=key=='lod1'
    item=meta[key] if far else meta
    filename=spec['lod1' if far else 'file']
    assert item['file']=='v4_facades/'+filename
    data=(OUT/filename).read_bytes()
    assert sha256(data).hexdigest()==item['sha256']
    magic,version,total,n,tag=struct.unpack_from('<4sIII4s',data)
    assert (magic,version,total,tag)==(b'glTF',2,len(data),b'JSON')
    assert len(data)==item['bytes']<=1500000
    doc=json.loads(data[20:20+n])
    assert struct.unpack_from('<I4s',data,n+20)==(total-28-n,b'BIN\0')
    assert doc['nodes'][0]['name']==spec['id']
    assert [m['name'] for m in doc['materials']]==item['materials']
    assert set(item['materials'])<=c.ALL_MATERIALS
    def values(index):
        a=doc['accessors'][index]
        v=doc['bufferViews'][a['bufferView']]
        begin=n+28+v['byteOffset']
        fmt={5123:'H',5125:'I',5126:'3f'}[a['componentType']]
        rows=list(struct.iter_unpack('<'+fmt,data[begin:begin+v['byteLength']]))
        assert len(rows)==a['count']
        return rows
    count=0
    points=[]
    deck=meta['mount'].get('deckY')
    area=0
    for p in doc['meshes'][0]['primitives']:
        attrs=p['attributes']
        assert set(attrs)=={'POSITION','COLOR_0','NORMAL','TEXCOORD_0'}
        xyz=values(attrs['POSITION'])
        indices=[i[0] for i in values(p['indices'])]
        assert len(indices)%3==0 and max(indices)<len(xyz)
        assert all(doc['accessors'][i]['count']==len(xyz) for i in attrs.values())
        points.extend(xyz)
        count+=len(indices)//3
        if 'clearWidth' in meta['mount']:
            for j in range(0,len(indices),3):
                a,b,f=(xyz[i] for i in indices[j:j+3])
                assert not lane_intersection([a,b,f],meta['mount']), (filename,a,b,f)
                if deck is not None and all(abs(q[1]-deck)<.00002 for q in (a,b,f)):
                    area+=max(0,(b[2]-a[2])*(f[0]-a[0])-(b[0]-a[0])*(f[2]-a[2]))/2
    assert count==meta['triangles'][key]
    if deck is not None:
        assert area>=spec['dims'][0]*meta['mount']['clearWidth'],(filename,area)
    assert item['dimensions']==spec['dims']
    assert close([list(map(op,zip(*points))) for op in (min,max)],item['bounds']),filename
    assert item['bounds']==bounds_for(spec)


def verify(specs,assets):
    assert assets.keys()==specs.keys() and len(assets)==112
    names=set()
    ratios=[]
    for key,s in specs.items():
        row=assets[key]
        assert row['part'] is None and row['tier']==2
        for field in ('anchor','family','walk','variant','collider'):
            assert row[field]==s[field]
        if s['variant'].endswith(('IronLantern','GasLamp')):
            assert row['lights']
        for lamp in row['lights']:
            assert {'point','kind','color','distance','intensity','pool'}<=lamp.keys()
            assert all(a<=v<=b for a,v,b in zip(row['bounds'][0],lamp['point'],row['bounds'][1]))
        names.add(s['file'])
        readback(s,row,'lod0')
        n=row['triangles']['lod0']
        if s['lod1']:
            readback(s,row,'lod1')
            names.add(s['lod1'])
            ratios.append(row['triangles']['lod1']/n)
            assert ratios[-1]<=.4,key
        else:
            assert n<=1500,key
    files=list(OUT.glob('*.glb'))
    assert len(names)==136 and {p.name for p in files}==names
    assert len({sha256(p.read_bytes()).digest() for p in files})==136
    print('A1F verified',len(assets),'models +',len(ratios),'LOD1, highest ratio',
          max(ratios),'largest',max(p.stat().st_size for p in files),'bytes',
          'total',sum(p.stat().st_size for p in files),'bytes',flush=True)


def main():
    specs={s['id']:s for s in json.loads(SOURCE.read_bytes())['assets']
           if s['kit']=='arch' and s['family'] in FAMILIES}
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    if args!=['--check']:
        c.reset()
        assets={}
        for i,(key,s) in enumerate(specs.items()):
            if i%8==0:
                print('A1F',i,key,flush=True)
            assets[key]=build(s)
        verify(specs,assets)
        MANIFEST.parent.mkdir(parents=True,exist_ok=True)
        doc=dict(version=1,kit='arch',up='+Y',front='+Z',assets=assets)
        MANIFEST.write_text(json.dumps(doc,ensure_ascii=False,indent=1)+'\n',encoding='utf8')
    verify(specs,json.loads(MANIFEST.read_bytes())['assets'])


if __name__=='__main__':
    main()
