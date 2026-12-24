"""Original interior structures. Blender 4.5 --background --python tools/blender/interior_struct_v4.py"""
import hashlib
import json
from math import atan2, ceil, cos, hypot, pi, sin, tau
from pathlib import Path
import struct
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
import common as c

SOURCE = ROOT / 'docs/v4-map-overhaul/design-spec/data/assets.v4.json'
OUT = ROOT / 'web/world/scene-assets/models/interior/v4_struct'
MANIFEST = HERE / 'v4_manifests/interior_struct.json'
FALLBACK = dict(mezzanine='mezzanine', stageRiser='landing', sunkenPit='wellGuard',
                interiorStair='stair.wing', partition='screen', beamCeiling='wall.timber',
                barCounter='reception')


def box(mat, x, y, z, w, h, d, bevel=0):
    return c.box(mat, (x,y,z), (w,h,d), mat, bevel, 1)


def xyz(p, y):
    return p[0], y, p[1]


def mix(a, b, t):
    return tuple(u+(v-u)*t for u,v in zip(a,b))


def point(p, theta, side=0, run=0):
    return (p[0]+side*cos(theta)+run*sin(theta), p[1]+side*sin(theta)-run*cos(theta))


def slab(mat, poly, bottom, top):
    """Closed horizontal prism, either perimeter winding accepted."""
    area = sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(poly,poly[1:]+poly[:1]))
    assert abs(area) > 1e-7 and top > bottom
    if area > 0:
        poly = poly[::-1]
    n = len(poly)
    faces = [tuple(reversed(range(n))), tuple(range(n,2*n))]
    faces += [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    return c.mesh(mat, [xyz(p,y) for y in (bottom,top) for p in poly], faces, mat)


def band(mat, pairs, depth):
    """Sweep left/right top edges along a strip. Keep shared seams at all miters."""
    verts, faces = [], [(3,2,1,0)]
    for a,b in pairs:
        i = len(verts)
        verts.extend([a,b,(b[0],b[1]-depth,b[2]),(a[0],a[1]-depth,a[2])])
        if i:
            for k in range(4):
                j = i+(k+1)%4
                faces.append((i+k-4,j-4,j,i+k))
    i = len(verts)-4
    faces.append((i,i+1,i+2,i+3))
    return c.mesh(mat, verts, faces, mat)


def rail(mat, a, b, y, width, height):
    angle = atan2(b[1]-a[1],b[0]-a[0])
    obj = box(mat, *xyz(mix(a,b,.5),y), hypot(b[0]-a[0],b[1]-a[1]), height, width)
    obj.rotation_euler.z = -angle
    return obj


def polar(r, n, z=0, stretch=1, phase=0):
    return [(r*sin(tau*i/n+phase),z+stretch*r*cos(tau*i/n+phase)) for i in range(n)]


def mezzanine(a, low):
    kind = a['variant']
    d = a['dims'][2]
    # Socket at bearing datum, in the middle of the rear strip. Arms face the room.
    hw = 4-d
    end = d/2 + 3.6
    arm = kind != 'straight'
    both = kind in ('U','ring')
    ring = kind == 'ring'
    blocks = [(-4,4,-d/2,d/2)]
    if arm:
        blocks.append((-4,-hw,d/2,end))
    if both:
        blocks.append((hw,4,d/2,end))
    if ring:
        blocks.append((-4,4,end,end+d))
    for x0,x1,z0,z1 in blocks:
        x,z,w,l = (x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0
        box('wood',x,.252,z,w,.076,l)
        box('parquet',x,.32,z,w,.06,l)
        for sign in (-1,1):
            box('timberFrame',x,.107,z+sign*(l/2-.14),w,.214,.18)
            if not low:
                box('brass',x,.29,z+sign*(l/2-.0215),w,.032,.043)
        if not low:
            for i in range(ceil(w/1.65)):
                px = x0+(i+.5)*w/ceil(w/1.65)
                box('wood',px,.17,z,.14,.11,l-.45)
                c.beam('knee',(px,.064,z+l/2-.18),(px,.182,z+l/2-.76),.061,'iron',4)
    # Keep a 1.5 m stair gate at the rear gallery. End returns have wall sockets.
    left,right = (-hw if arm else -3.91),(hw if both else 3.91)
    edges = [((left,d/2-.09),(-.75,d/2-.09)),((.75,d/2-.09),(right,d/2-.09))]
    if arm:
        edges.append(((-hw-.07,d/2),(-hw-.07,end-.09)))
    if both:
        edges.append(((hw+.07,d/2),(hw+.07,end-.09)))
    if ring:
        edges.append(((-hw,end+.07),(hw,end+.07)))
    for start,stop in edges:
        length = hypot(stop[0]-start[0],stop[1]-start[1])
        rail('wood',start,stop,1.21,.14,.09)
        rail('iron',start,stop,.441,.105,.095)
        if not low:
            rail('brass',start,stop,1.161,.13,.018)
        bays = ceil(length/1.98)
        for i in range(bays+1):
            x,z = mix(start,stop,i/bays)
            box('wood',x,.835,z,.136,.97,.136)
            if not low:
                box('brass',x,1.255,z,.17,.072,.17)
                if not ring or a['lod1']:
                    box('iron',x,.53,z,.16,.125,.16)
        div = 2 if low else (4 if ring else 5)
        for i in range(1,bays*div):
            if i%div == 0:
                continue
            x,z = mix(start,stop,i/(bays*div))
            if a['lod1'] and not low:
                c.lathe('baluster',(x,.485,z),[(0,.055),(.1,.055),(.17,.032),
                        (.27,.061),(.43,.04),(.58,.028),(.63,.052),(.69,.052)],'iron',6)
            else:
                box('iron',x,.825,z,.06,.69,.06)
    return dict(mount=dict(deckY=.35,gate=[0,.35,d/2],rects=blocks))


def stage(a, low):
    kind = a['variant']
    h = a['dims'][1]
    n = round(h/.15)
    run = n*.3
    w = {'rect':1.95,'apse':2.4,'thrust':1.56,'tiered':4.8}[kind]
    if kind == 'apse':
        poly = [(-3,-run),(3,-run)] + [(3*cos(pi*i/14),-run-.36-(3.64-run)*sin(pi*i/14))
                                         for i in range(15)]
    elif kind == 'thrust':
        poly = [(-1.42,-run),(1.42,-run),(1.72,-run-.3),(1.72,-run-.68),
                (3,-run-.68),(3,-4),(-3,-4),(-3,-run-.68),(-1.72,-run-.68),(-1.72,-run-.3)]
    elif kind == 'tiered':
        poly = [(-2.45,-run),(2.45,-run),(3,-run-.46),(3,-4),(-3,-4),(-3,-run-.46)]
    else:
        poly = [(-3,-run),(3,-run),(3,-4),(-3,-4)]
    slab('wood',poly,0,h-.115)
    slab('brass',poly,h-.115,h-.085)
    slab('marble',poly,h-.085,h-.001)
    inset = [mix(p,(0,-(4+run)/2),.09) for p in poly]
    slab('checkerMarble' if kind=='apse' else 'parquet',inset,h-.005,h)
    for i in range(n):
        y,z = (i+1)*h/n,-.3*(i+.5)
        width = w+((n-i)*.14 if kind=='tiered' else 0)
        box('wood',0,(y-.002)/2,z,width,y-.002,.298)
        box('carpet',0,y-.024,z-.02,width*.69,.048,.258)
        box('marble',0,y-.026,z+.129,width+.028,.052,.042,.006)
        box('brass',0,y-.072,z+.146,width,.017,.008)
    for sign in (-1,1):
        for j in range(3):
            x = sign*(1.3+j*.66)
            if abs(x) > poly[1][0]-.26 or abs(x)<w/2+.25:
                continue
            box('darkWood',x,(h-.12)/2,-run+.014,.58,h-.19,.036,.009)
            box('wood',x,(h-.12)/2,-run+.04,.49,h-.28,.027)
            c.beam('stud',(x,(h-.12)/2,-run+.05),(x,(h-.12)/2,-run+.072),.052,'brass',6)
    return dict(mount=dict(deckY=h,outline=poly,entry=[0,h,-run]),
                steps=step_info(h,n,w,[(0,i*h/n,-.3*i) for i in range(n+1)]))


def step_info(h,n,width,anchors,landings=None):
    return dict(riser=h/n,tread=.3,n=n,width=width,landings=landings or [],anchors=anchors)


def pit(a, low):
    kind = a['variant']
    depth = a['dims'][1]
    n = {0.6:4,1.2:8,2.4:14}[depth]
    half = .68
    if kind=='round':
        shape = polar(3,20)
    elif kind=='octagon':
        shape = polar(3/cos(pi/8),8,phase=pi/8)
    elif kind=='tiered':
        shape = [(-2.1,3),(2.1,3),(3,2.1),(3,-2.1),(2.1,-3),(-2.1,-3),(-3,-2.1),(-3,2.1)]
    else:
        shape = [(-3,3),(3,3),(3,-3),(-3,-3)]
    # Cut the mouth out of each coping strip. Vertical basin lining stops at the stair cheeks.
    def horseshoe(s):
        points = [(x*s,z*s) for x,z in shape]
        chain = []
        for p,q in zip(points,points[1:]+points[:1]):
            if min(p[1],q[1])>0 and q[0]>p[0]:
                for x in (-half,half):
                    if p[0]<x<q[0]:
                        chain.append(mix(p,q,(x-p[0])/(q[0]-p[0])))
            if q[1]<=0 or abs(q[0])>=half:
                chain.append(q)
        i = max(range(len(chain)),key=lambda j: chain[j][1]-abs(chain[j][0]-half))
        return chain[i:]+chain[:i]
    tiers = [(1,0),(.947,0),(.947,-.12),(.92,-.12),(.92,-depth)]
    if kind=='tiered':
        tiers = [(1,0),(.94,0),(.94,-depth*.33),(.82,-depth*.33),
                 (.82,-depth*.66),(.70,-depth*.66),(.70,-depth)]
    sections = [horseshoe(s) for s,y in tiers]
    for j,((s,y),(t,v)) in enumerate(zip(tiers,tiers[1:])):
        outer,inner = sections[j],sections[j+1]
        assert len(outer)==len(inner)
        if s==t:
            backing = horseshoe(s+.012)
            band('tile',[(xyz(p,y),xyz(q,y)) for p,q in zip(inner,backing)],y-v)
        else:
            band('wood' if j==0 else 'copingStone',
                 [(xyz(p,y),xyz(q,y)) for p,q in zip(inner,outer)],.06)
    slab('terrazzo',shape,-depth-.07,-depth)
    # Inlaid dance floor and small compass rose beyond the lowest tread.
    z0 = min(0,3-.3*n-.72)
    for r,mat,offset in ((.57,'wood',.001),(.51,'tile',.002),(.24,'brass',.003)):
        slab(mat,polar(r,8,z0),-depth-.01,-depth+offset)
    front = sections[0][0][1]
    box('tile',0,-depth/2,front-.02,2*half,depth,.04)
    for i in range(n):
        drop = depth*(i+1)/n
        z = front-(i+.5)*.3
        if i<n-1:
            box('tile',0,-(depth+drop)/2,z,2*half,depth-drop,.30)
        box('wood',0,-drop-.023,z+.13,2*half,.048,.04)
        for sign in (-1,1):
            box('terrazzo',sign*(half-.027),-drop+.061,z,.058,.13,.30)
    return dict(steps=step_info(depth,n,2*half-.12,[(0,-i*depth/n,front-.3*i) for i in range(n+1)]),
                mount=dict(deckY=-depth,outline=shape))


def stair(a, low):
    kind,h = a['variant'],a['dims'][1]
    spiral,ladder = kind=='spiral',kind=='ladder'
    half = .57 if ladder else .67
    rise = h/18
    pos,theta = (0,0),0
    anchors = [xyz(pos,0)]
    landings = []

    def advance(length, turn):
        nonlocal pos,theta
        chord = length if not turn else 2*sin(turn/2)*length/turn
        pos = point(pos,theta+turn/2,run=chord)
        theta += turn
        return pos,theta

    def rails(path,sides=(-1,1),posts=True):
        # Sloping stringers support each nosing. Continuous shaped rails share the same path.
        for sign in sides:
            def strip(mat,r,offset,thickness,w):
                sample = path if spiral or kind in ('curved','doubleCurved') else [path[0],path[-1]]
                if (low or (spiral and mat=='iron')) and len(sample)>2:
                    sample = sample[::2] + ([sample[-1]] if len(sample)%2==0 else [])
                pairs = [(xyz(point(p,t,sign*r-w/2),max(thickness,y+offset)),
                          xyz(point(p,t,sign*r+w/2),max(thickness,y+offset))) for p,t,y in sample]
                band(mat,pairs,thickness)
            if posts:
                strip('iron',half-.06,.02 if not ladder else .085,.16,.085)
            strip('wood',half-.055,.91,.082,.105)
            if not low and not spiral:
                strip('iron',half-.055,.38,.049,.043)
                strip('brass',half-.055,.842,.022,.11)
            if not posts:
                continue
            stride = 3 if not low and not spiral else 5
            for i,(p,t,y) in enumerate(path):
                if i not in (0,len(path)-1) and i%stride:
                    continue
                x,z = point(p,t,sign*(half-.055),.055 if i==0 else -.055 if i==len(path)-1 else 0)
                box('iron',x,y+.47225,z,.073,.9445,.073)
                if not low and not spiral and i in (0,len(path)-1):
                    box('brass',x,y+.887,z,.11,.115,.11)
                    box('wood',x,y+.14,z,.104,.24,.104)
    for flight in (0,1):
        turn = {'curved':pi/36,'doubleCurved':(-1)**flight*pi/18,'spiral':.264}.get(kind,0)
        path = [(pos,theta,flight*9*rise)]
        for i in range(9):
            j = flight*9+i
            y = rise*(j+1)
            p,t = pos,theta
            q,u = advance(.15 if ladder else .30,turn)
            path.append((q,u,y))
            anchors.append(xyz(q,y))
            def step(mat,l,r,tail,ht,top,inset=0):
                slab(mat,[point(p,t,l,inset),point(p,t,r,inset),point(tail[0],tail[1],r),
                          point(tail[0],tail[1],l)],top-ht,top)
            if ladder:
                # Alternating ship stairs: overlapping .30 m treads on opposite sides.
                s = 1 if j%2 else -1
                box('wood',s*.25,y-.039,p[1]-.15,.63,.078,.30)
                box('carpet',s*.25,y-.008,p[1]-.13,.41,.019,.16)
                box('iron',0,y-.068,p[1]-.055,2*half,.06,.074)
            else:
                step('wood',-half,half,(q,u),rise if j==0 else .096,y,0 if low else .006)
                if not low:
                    step('carpet',-.388,.388,(q,u),.041,y+.002,.017)
                    step('brass',-half+.003,half-.003,(mix(p,q,.103),t+(u-t)*.103),.044,y+.004)
                    if not spiral:
                        step('darkWood',-half+.035,half-.035,(mix(p,q,.16),t+(u-t)*.16),
                             rise-.04,y-.04,.003)
                        for s in (-1,1):
                            step('brass',s*.36-.014,s*.36+.014,(q,u),.018,y+.003,.022)
        # Clamp the sloped apron at the foot, and leave a smooth transition to the landing.
        rails(path)
        if not flight:
            y = 9*rise
            if spiral:
                arc = [(pos,theta,y)]+[(*advance(.3,turn),y) for _ in range(4)]
                band('wood',[(xyz(point(p,t,-half),y),xyz(point(p,t,half),y)) for p,t,_ in arc],.16)
                rails(arc,posts=False)
                center = arc[2][0]
                size = [1.34,1.2]
                anchors.extend(xyz(p,y) for p,t,_ in arc[1:])
            else:
                x,z = pos
                width = 2.88 if kind=='U' else 1.34
                center = point(pos,theta,width/2-.67,.67)
                size = [width,1.34]
                box('wood',*xyz(center,y-.11),width,.22,1.34).rotation_euler.z = -theta
                if not low:
                    box('carpet',*xyz(center,y-.01),width-.29,.024,1.05).rotation_euler.z = -theta
                for s in (-1,1):
                    box('iron',*xyz(point(center,theta,s*(width/2-.12)),y/2),.115,y,.115)
                anchors.append(xyz((x,z-.67),y))
                if kind in ('U','L'):
                    a1,b1 = (x-.61,z-1.28),(x+width-.73,z-1.28)
                    rail('wood',a1,b1,y+.87,.11,.082)
                    for px,pz in (a1,b1):
                        box('iron',px,y+.45,pz,.081,.90,.081)
                    rail('wood',a1,(x-.61,z),y+.87,.11,.082)
                    if kind=='U':
                        pos,theta = (x+1.54,z),pi
                        anchors.append(xyz((x+1.54,z-.67),y))
                        rail('wood',b1,(x+2.15,z),y+.87,.11,.082)
                    else:
                        pos,theta = (x+.67,z-.67),pi/2
                else:
                    # The curved runs meet an oriented square landing.
                    pos = point((x,z),theta,run=1.34)
                    center = mix((x,z),pos,.5)
                    anchors[-1] = xyz(center,y)
                    rails([((x,z),theta,y),(pos,theta,y)],posts=False)
                anchors.append(xyz(pos,y))
            landings.append(dict(at=xyz(center,y),size=size))
    steps = step_info(h,18,round(2*half-.22,2),anchors,landings)
    if ladder:
        steps.update(alternating=True,advance=.15)
    return dict(steps=steps,
                mount=dict(exit=xyz(pos,h),heading=theta))


def partition(a, low):
    kind,w = a['variant'],a['dims'][0]
    end = w/2-.085
    if kind=='screenFold':
        n = w+1
        for i in range(n):
            p = (-w/2+i*w/n,(-1)**i*.17)
            q = (p[0]+w/n,-p[1])
            h = 1.69+.21*sin((i+.5)*pi/n)
            rail('brocade' if i%2 else 'paper',p,q,h*.5+.06,.05,h-.12)
            for y in (.2,.39,h-.14,h):
                rail('lacquerRed' if y==h else 'wood',p,q,y,.074,.055)
            for x,z in ([p,q] if not i else [q]):
                box('darkWood',x,.96,z,.064,1.92,.064)
                for y in (.21,1.55):
                    box('brass',x,y,z,.083,.092,.083)
            # Inlaid sun / moon discs on the folds.
            x,z = mix(p,q,.5)
            c.beam('crest',(x,1.22,z-.043),(x,1.22,z+.043),.135,'brass',8)
        return {}
    if kind in ('archway','colonnade'):
        count = 2 if kind=='colonnade' and w==4 else 1
        span = (w-.29)/count
        base = 1.91 if kind=='archway' else 2.02
        for i in range(count+1):
            x = (i-count/2)*span
            c.lathe('pier',(x,0,0),[(0,.168),(.15,.168),(.18,.127),(.24,.128),
                     (.31,.096),(base-.22,.088),(base-.14,.125),(base-.06,.124),
                     (base,.158)],'marble',8)
            for y in (.2,base-.21):
                c.cylinder('collar',(x,y,0),.133,.043,'brass',8)
            box('wood',x,base,0,.34,.114,.34,.014)
        for i in range(count):
            x = (i+.5-count/2)*span
            c.arch('arch',(x,base,0),span,2.33-base,.14,.255,'plaster',steps=9)
            c.arch('filet',(x,base,.133),span,2.33-base,.032,.018,'brass',steps=8)
            box('wood',x,2.313,0,.15,.174,.31)
        if kind=='colonnade':
            box('darkWood',0,2.414,0,w,.09,.28)
        return dict(clearWidth=span-.34)
    h = 1.12 if kind=='halfWall' else 2.4
    for s in (-1,1):
        box('wood',s*end,h/2,0,.123,h,.15,.009)
        for y in (.093,h-.146):
            box('brass',s*end,y,0,.15,.086,.174)
    box('darkWood',0,h-.05,0,w,.1,.21,.012)
    if kind=='curtain':
        for s in (-1,1):
            c.cloth('drape',(s*w*.336,1.218,0),w*.33,2.18,'velvet',folds=5,rows=5)
            box('brass',s*w*.336,1,.05,w*.303,.091,.194,.012)
        c.cloth('valance',(0,2.187,.07),w,.284,'brocade',folds=8,rows=3)
    elif kind=='beadCurtain':
        count = 6*w-1
        for i in range(count):
            x = (i/(count-1)-.5)*(w-.37)
            y = .24+1.49*cos(pi*x/w)**6+.12*(i%2)
            box('ropeHemp',x,(y+2.35)/2,0,.016,2.35-y,.016)
            for b in (0,.13):
                c.cylinder('bead',(x,y+b,0),.04,.086,'brass' if b else 'stainedAmber',5)
            box('velvet',x,y-.1,0,.046,.128,.046)
    elif kind=='halfWall':
        box('plaster',0,.54,0,w-.22,1.04,.12)
        box('wood',0,.12,0,w-.18,.24,.18)
        for i in range(w*2):
            x = (i+.5)/(2*w)*(w-.28)-end+.055
            box('wainscot',x,.593,0,(w-.28)/(2*w)-.045,.621,.146,.009)
            box('wood',x,.591,0,.175,.175,.158).rotation_euler.y = .785
    elif kind=='shoji':
        n = w
        for i in range(n):
            x,z = (i-(n-1)/2)*.94,(-1)**i*.035
            box('washiPanel',x,1.27,z,.935,2.1,.021)
            c.lattice('grid',(x,1.33,z),.94,2,.049,'wood',cols=4,rows=7,bar=.026,bevel=0)
            box('cedarWood',x,.172,z,.934,.344,.053)
            box('iron',x+(-1)**i*.375,1.06,z+.028,.06,.16,.031)
    else:
        for y in (.08,.33,1.82,2.12):
            box('bronze',0,y,0,w-.15,.07,.083)
        for i in range(1,5*w):
            x = (i/(5*w)-.5)*(w-.19)
            box('copper',x,1.2,0,.038,2.26,.038)
            box('brass',x,1.97,0,.119,.119,.052).rotation_euler.y=pi/4
            if i%2:
                c.arch('grille',(x,1.61,0),.36,.204,.031,.044,'bronze',steps=3)
    return {}


def ceiling(a, low):
    kind,w = a['variant'],a['dims'][0]
    e = w/2-.15
    for s in (-1,1):
        box('wood',s*e,-.135,0,.3,.27,w)
        box('iron',0,-.08,s*e,w-.6,.16,.24)
    if kind=='timberBeams':
        for i in range(w//2+1):
            z = e*(4*i/w-1)
            box('timberFrame',0,-.313,z,w,.222,.255,.016)
            for s in (-1,1):
                x = s*(e-.17)
                box('iron',x,-.319,z,.146,.246,.28)
                c.beam('brace',(s*e,-.56,z),(s*(e-.8),-.36,z),.094,'wood',4)
                box('wood',s*e,-.415,z,.248,.37,.23)
                c.cylinder('bolt',(x,-.461,z),.052,.055,'brass',6)
        for x in (-w/4,0,w/4):
            box('wood',x,-.108,0,.141,.216,w)
    elif kind=='ironTruss':
        for z in (-e,0,e):
            for y in (-.055,-.533):
                box('castIron',0,y,z,w,.11,.139)
            for i in range(w+1):
                x,y = -w/2+i,-.513 if i%2 else -.085
                if i<w:
                    c.beam('truss',(x,y,z),(x+1,-.598-y,z),.071,'iron',4)
                box('rivetSteel',x,y,z,.139,.144,.184)
        for x in (-e,0,e):
            box('iron',x,-.41,0,.096,.14,w)
    elif kind=='vaultRib':
        for z in (-e,0,e):
            for direction in (0,pi/2):
                rib = c.arch('rib',(0,-.535,z),w-.31,.458,.121,.162,'plaster',steps=10)
                rib.rotation_euler.z = direction
                if direction:
                    rib.location = c.to_blender((z,-.306,0))
        for s in (-1,1):
            for t in (-1,1):
                c.cylinder('spring',(s*e,-.369,t*e),.208,.456,'marble',8)
        c.lathe('boss',(0,-.6,0),[(0,.09),(.18,.24),(.23,.18),(.48,.18),(.59,.31)],'brass',8)
    elif kind=='coffered':
        n = min(w//2,5)
        for i in range(n+1):
            p = -e+2*e*i/n
            box('wood',p,-.219,0,.169,.38,w)
            box('wood',0,-.234,p,w,.38,.169)
            box('brass',0,-.434,p,w,.034,.087)
        for i in range(n):
            for j in range(n):
                x,z = [-e+2*e*(k+.5)/n for k in (i,j)]
                box('plaster',x,-.042,z,2*e/n-.103,.084,2*e/n-.103)
                box('brocade',x,-.092,z,1.38,.028,1.38)
                box('brass',x,-.146,z,.33,.112,.33).rotation_euler.z=pi/4
    else:
        for x,r in ((-e*.71,.142),(-e*.59,.066),(0,.096),(e*.73,.135)):
            c.beam('steam',(x,-.348,-w/2),(x,-.348,w/2),r,'copperPipe',10)
            for z in (-e,0,e):
                c.beam('union',(x,-.348,z-.077),(x,-.348,z+.077),r+.035,'iron',8)
                box('iron',x,-.146,z,.05,.29,.075)
        for z in (-w/4,w/4):
            c.beam('cross',(-w/2,-.541,z),(w/2,-.541,z),.055,'copperPipe',8)
            for x in (-e*.71,e*.73):
                c.cylinder('valve',(x,-.491,z),.104,.215,'verdigrisCopper',8)
    return dict(noPick=True,layer=2)


def bar(a, low):
    kind,w = a['variant'],a['dims'][0]
    ring = kind.startswith('ring')
    e = w/2
    if ring:
        radius = e-.52
        origin = radius+.495
        def route(r):
            return [((radius+r)*sin(tau*i/12),origin+(radius+r)*cos(tau*i/12)) for i in range(13)]
        trunk = kind=='ringTrunk'
        material = 'bark' if trunk else 'marble'
        c.lathe('core',(0,0,origin),[(0,.46),(.27,.39),(.44,.28),(1.16,.239),(1.89,.24),
                (2.21,.31),(2.34,.37),(2.5,.37)],material,8)
        for y in (1.24,1.64,2.04):
            c.cylinder('cellar',(0,y,origin),.59,.072,'wood',9)
            c.cylinder('collar',(0,y-.058,origin),.345,.072,'brass',8)
        if trunk:
            for i in range(4):
                x,z = polar(.72,4,origin)[i]
                c.beam('bough',(0,1.87,origin),(x,2.46,z),.105,'bark',6)
        else:
            for s in (-1,1):
                box('wood',s*.49,1.825,origin,.07,1.24,.15)
            c.cylinder('capital',(0,2.361,origin),.615,.11,'wood',12)
        shelf = [(x,1.28+.4*(i%2),z) for i,(x,z) in enumerate(polar(.463,6,origin))]
        table = [0,1.1,origin+radius]
    else:
        def route(r):
            if kind=='curved':
                return [((e-.28+.36*r)*sin(i*pi/12),1.22+(.89+r)*cos(i*pi/12)) for i in range(-6,7)]
            if kind=='L':
                return [(-e+.53-r,.38),(-e+.53-r,1.91+r),(e,1.91+r)]
            if kind=='corner':
                return [(-e,.94+r),(-e*.38-.12*r,1.97+r),(e*.38+.12*r,1.97+r),(e,.94+r)]
            return [(-e,1.77+r),(e,1.77+r)]
        table = [0,1.1,max(z for x,z in route(0))]
        rack = w-(1.22 if kind=='L' else .46)
        mid = .52 if kind=='L' else 0
        box('wainscot',mid,1.13,.062,rack,2.26,.124)
        box('wood',mid,.415,.214,rack,.83,.428)
        for x in (mid-rack*.47,mid,mid+rack*.47):
            box('darkWood',x,1.16,.22,.11,2.32,.295)
        for y in (.86,1.315,1.745,2.246):
            box('wood',mid,y,.224,rack+.093,.084,.392)
            box('brass',mid,y,.422,rack+.078,.027,.02)
        for s in (-1,1):
            x = mid+s*rack*.235
            box('stainedAmber',x,1.57,.133,rack*.378,1.244,.024)
            box('darkWood',x,.442,.433,rack*.364,.562,.041)
            box('brass',x,.66,.481,.192,.044,.064)
        shelf = [(mid+u*rack,y,.275) for u,y in
                 ((-.32,.91),(-.21,.91),(.33,.91),(.17,1.36),(.25,1.36),(-.14,1.79))]
    # Flush stone top, recessed apron, stepped base, and an offset brass foot rail.
    for mat,r,y,d in [('wood',.296,1,.93),('darkWood',.32,.158,.158),
                      ('brass',.333,.974,.049),('marble',.394,1.1,.103)]:
        band(mat,[(xyz(p,y),xyz(q,y)) for p,q in zip(route(-r),route(r))],d)
    band('brass',[(xyz(p,.246),xyz(q,.246)) for p,q in zip(route(.435),route(.495))],.055)
    edge = route(.305)
    for p,q in zip(edge,edge[1:]):
        n = 1 if ring else ceil(hypot(q[0]-p[0],q[1]-p[1])/1.04)
        for i in range(n):
            rail('wainscot',mix(p,q,(i+.04)/n),mix(p,q,(i+.96)/n),.558,.047,.654)
    for i,(p,q) in enumerate(zip(route(.263),route(.472))):
        if (ring or kind=='curved') and i%3:
            continue
        rail('iron',p,q,.208,.078,.085)
    if kind=='straight':
        for x in (-w/4,0,w/4):
            box('iron',x,.208,2.139,.064,.083,.21)
    for i,(x,y,z) in enumerate(shelf):
        r = .061 if i%2 else .074
        c.lathe('flask',(x,y-.009,z),[(0,r),(.165+.03*(i%3),r),(.213+.03*(i%3),.027),
                (.304+.029*(i%3),.027)],['glass','stainedAmber','ceramicTile'][i%3],5 if ring else 6)
    x,y,z = table
    c.cylinder('tray',(x+.49,y+.017,z-.037),.177,.034,'brass',10)
    for dx in (.43,.55):
        c.lathe('goblet',(dx,y+.034,z-.037),[(0,.049),(.067,.022),(.13,.054),(.186,.054)],'glass',6)
    return dict(tabletop=table)


BUILD = dict(mezzanine=mezzanine,stageRiser=stage,sunkenPit=pit,interiorStair=stair,
             partition=partition,beamCeiling=ceiling,barCounter=bar)


def inspect(path, info):
    data = path.read_bytes()
    magic,v,total,span,tag = struct.unpack_from('<4sIII4s',data)
    assert (magic,v,total,tag)==(b'glTF',2,len(data),b'JSON') and total<=1500000
    doc = json.loads(data[20:20+span])
    assert 'images' not in doc and len(doc['meshes'])==1
    assert [m['name'] for m in doc['materials']]==info['materials']
    count,shades = 0,set()
    for p in doc['meshes'][0]['primitives']:
        attrs = p['attributes']
        assert set(attrs)=={'POSITION','NORMAL','TEXCOORD_0','COLOR_0'}
        ac = doc['accessors'][attrs['COLOR_0']]
        view = doc['bufferViews'][ac['bufferView']]
        base = span+28+view['byteOffset']
        shades.update(data[base:base+view['byteLength']:4])
        assert ac['normalized'] and ac['count']==doc['accessors'][attrs['POSITION']]['count']
        count += doc['accessors'][p['indices']]['count']
    assert count==info['triangles']*3 and len(shades)>1
    return hashlib.sha256(data).hexdigest()


def rounded(x):
    if isinstance(x,float):
        return round(x,6)
    if isinstance(x,(tuple,list)):
        return [rounded(y) for y in x]
    if isinstance(x,dict):
        return {k:rounded(v) for k,v in x.items()}
    return x


def build(a):
    family = a['family']
    def emit(low):
        c.reset()
        extra = BUILD[family](a,low)
        path = OUT / a['lod1' if low else 'file']
        ground = family not in ('beamCeiling','sunkenPit','interiorStair','mezzanine')
        info = c.export_glb(path,ground=ground,name=path.stem, max_bytes=1500000)
        sig = inspect(path,info)
        lo,hi = info['bounds']
        return info,extra,dict(file='v4_struct/'+path.name,sha256=sig,bytes=info['bytes'],
                               dimensions=[v-u for u,v in zip(lo,hi)],
                               bounds=[lo,hi],materials=info['materials'])
    main,extra,entry = emit(False)
    lo,hi = main['bounds']
    entry.update(part=None,tier=2,variant=a['variant'],family=family,size=a['size'],
                 nominalDimensions=a['dims'],anchor=a['anchor'],
                 centerXZ=[(lo[i]+hi[i])/2 for i in (0,2)],triangles=dict(lod0=main['triangles']),
                 collider=a['collider'],walk=a['walk'],lights=[],pivots=[],usedBy=[],
                 fallback='interior.'+FALLBACK[family],**extra)
    if a['lod1']:
        small,other,ref = emit(True)
        assert other==extra
        entry.update(lod1=ref)
        entry['triangles']['lod1'] = small['triangles']
        for b,d in zip(main['bounds'],small['bounds']):
            assert all(abs(p-q)<1e-5 for p,q in zip(b,d)), (a['file'],b,d)
    print(a['file'],entry['triangles'],rounded([lo,hi]),flush=True)
    return rounded(entry)


def validate(assets):
    files = set()
    for key,r in assets.items():
        lo,hi = r['bounds']
        assert abs(hi[1] if r['family'] in ('beamCeiling','sunkenPit') else lo[1])<1e-5,key
        if r['family']=='beamCeiling':
            assert r['noPick'] and r['layer']==2
        if r['walk']=='steps':
            steps = r['steps']
            assert .15<=steps['riser']<=.18 and len(steps['anchors'])>=steps['n']+1
            assert abs(steps['n']*steps['riser']-r['nominalDimensions'][1])<.0001
        if r['walk']=='deck':
            assert r['mount']['deckY']==r['nominalDimensions'][1]
        if r['family']=='barCounter':
            assert abs(lo[2])<1e-5
        if r['family']=='stageRiser':
            assert abs(hi[2])<1e-5
        tri = r['triangles']
        assert tri.get('lod1',0)<=tri['lod0']*.4 and (r.get('lod1') or tri['lod0']<=1500),(key,tri)
        for level in (r,r.get('lod1')):
            if level:
                path = OUT.parent / level['file']
                files.add(path)
                assert hashlib.sha256(path.read_bytes()).hexdigest()==level['sha256']
    assert len(files)==97 and files==set(OUT.glob('*.glb'))


def main():
    rows = [a for a in json.loads(SOURCE.read_text(encoding='utf8'))['assets']
            if a['kit']=='interior' and a['family'] in BUILD]
    assert len(rows)==84 and sum(bool(a['lod1']) for a in rows)==13
    assets = {a['id']:build(a) for a in rows}
    validate(assets)
    manifest = dict(version=1,kit='interior',up='+Y',front='+Z',unit='m',assets=assets)
    MANIFEST.parent.mkdir(parents=True,exist_ok=True)
    MANIFEST.write_text(json.dumps(manifest,indent=2,allow_nan=False)+'\n',encoding='utf8')
    print('PASS 84 interior structures / 97 GLB incl. 13 LOD1')


if __name__=='__main__':
    main()

