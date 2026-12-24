"""A1H | Blender 4.5 --background --python tools/blender/arch_houses_v4.py

Build closed solids in street coordinates. Both distances share the same design
curves, section breaks and attachment points. Only mouldings, small ironwork,
individual boards and curved subdivisions are reduced at distance.
"""
import sys
import json
import struct
from hashlib import sha256
from pathlib import Path
from math import cos, sin, pi, tau, hypot
from collections import Counter
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
import common as c

ROOT = HERE.parents[1]
SPEC = ROOT / 'docs/v4-map-overhaul/design-spec/data/assets.v4.json'
ARCH = ROOT / 'web/world/scene-assets/models/arch'
OUT = ARCH / 'v4_houses'
INDEX = HERE / 'v4_manifests/arch_houses.json'
T = 'timberFrame'
R = 'rivetSteel'
S = 'copingStone'
B = 'brass'
F = 'castIron'
W = 'cedarWood'
G = 'stainedAmber'
SIGNS = (-1, 1)


def pairs(p):
    return zip(p, p[1:]+p[:1])


def rect(x, z, w, d):
    return [(x+i*w/2, z+j*d/2) for i,j in ((-1,1),(1,1),(1,-1),(-1,-1))]


def stretch(p, sx, sz=None):
    return [(x*sx, z*(sz if sz is not None else sx)) for x,z in p]


def loop(p, y):
    return [(x,y,z) for x,z in p]


class Model:
    def __init__(self, spec, far):
        self.part = spec['variant']
        self.w, self.h, self.d = spec['dims']
        self.far = far
        self.small = not spec['lod1']
        self.fine = not (self.small or far)
        self.groups = {}
        self.pivots = []
        self.deck = None

    def loft(self, mat, *rings):
        """Parallel convex sections or successive rings along a rail."""
        v,f = self.groups.setdefault(mat, ([],[]))
        n = len(rings[0])
        f.append(tuple(reversed(range(len(v),len(v)+n))))
        for i, ring in enumerate(rings):
            assert len(ring) == n
            k = len(v)
            v.extend(ring)
            if i:
                for a in range(n):
                    b = (a+1)%n
                    f.append((k+a-n,k+b-n,k+b,k+a))
        f.append(tuple(range(len(v)-n,len(v))))

    def slab(self, mat, p, y, h):
        assert h > 0
        self.loft(mat,loop(p,y),loop(p,y+h))

    def box(self, mat, x,y,z, w,h,d):
        assert min(w,h,d)>0
        self.slab(mat,rect(x,z,w,d),y-h/2,h)

    def rod(self, mat, start, end, r, sides=4):
        a,b = Vector(start),Vector(end)
        direction = (b-a).normalized()
        u = direction.cross(Vector((0,1,0) if abs(direction.y)<.98 else (0,0,1))).normalized()
        v = direction.cross(u)
        assert direction.length>.99
        offsets = [r*(cos(tau*(i+.5)/sides)*u+sin(tau*(i+.5)/sides)*v) for i in range(sides)]
        self.loft(mat,*[[tuple(p+d) for d in offsets] for p in (a,b)])

    def turn(self, mat, x,z, profile, n=12):
        self.loft(mat,*[[(x+r*cos(i*tau/n),y,z-r*sin(i*tau/n)) for i in range(n)]
                         for y,r in profile])

    def eave(self, mat, p, y, height, sx, sz):
        # Swept hip or near-gable with deep barge boards and separate ridge.
        top = stretch(p,sx,sz)
        self.slab(T,stretch(p,.988),y-.17,.16)
        self.loft(mat,loop(p,y-.025),loop(top,y+height))
        self.slab('verdigrisCopper',top,y+height-.01,.1)
        if self.far:
            return
        for a,b in zip(p,top):
            self.rod('copperPatina',(a[0],y,a[1]),(b[0],y+height,b[1]),.078,6)
        for i in range(1,5):
            t = i/5
            ring = stretch(p,1-(1-sx)*t+.009,1-(1-sz)*t+.009)
            self.slab(mat,ring,y+t*height-.035,.06)

    def bay(self, a,b, base, height, door=False, glass=G, frame=T, ratio=.52):
        """Stiles, shutter hinges and headers in each wall's local basis."""
        dx,dz = b[0]-a[0],b[1]-a[1]
        length = hypot(dx,dz)
        u,v = dx/length,dz/length
        x,z = (a[0]+b[0])/2,(a[1]+b[1])/2
        def strip(mat,l,y,p,w,h,d):
            q = [(x+u*i-v*j,z+v*i+u*j) for i,j in rect(l,p,w,d)]
            self.slab(mat,q,base+y-h/2,h)
        wid = min(1.52 if door else 1.26,length*(.69 if door else ratio))
        h = height*(.85 if door else .49)
        y = h/2+.03 if door else height*.54
        strip('wood' if door else glass,0,y,.035,wid,h,.10)
        if self.far:
            return
        for s in SIGNS:
            strip(frame,s*wid*.5,y,.09,.086,h+.08,.14)
        strip(frame,0,y,.095,.06,h,.10)
        strip(frame,0,y+h*.18,.099,wid,.073,.11)
        strip(frame,0,y+h*.5,.10,wid+.26,.117,.18)
        strip(S,0,y-h*.5,.116,wid+.19,.114,.26)
        if door:
            for s in SIGNS:
                strip('bronze',0,y+h*s*.29,.098,wid,.085,.07)
                strip(B,s*.11,y-.05,.133,.058,.24,.127)
                strip(frame,s*(wid*.5+.095),y,.052,.12,h,.17)
            strip(glass,0,y+h*.33,.092,wid-.1,h*.21,.055)
            strip('slateRoof',0,y+h*.5+.125,.22,wid+.56,.14,.55)
        elif length>1.9:
            for s in SIGNS:
                strip(W,s*(wid*.5+.17),y,.044,.245,h*.94,.112)
                for t in SIGNS:
                    strip('bronze',s*(wid*.5+.17),y+t*h*.32,.109,.25,.062,.04)

    def storey(self,p,y,h,mat,door=False,spacing=2.55, skip=(),glass=G):
        self.slab(mat,p,y,h)
        self.slab(T if y else 'stone',stretch(p,1.033),y,.16 if y else .31)
        if not self.far:
            self.slab(W,stretch(p,1.026),y+h-.19,.13)
        for k,(a,b) in enumerate(pairs(p)):
            if k in skip:
                continue
            length = hypot(b[0]-a[0],b[1]-a[1])
            n = max(1,round(length/spacing))
            def point(i):
                return tuple(t+(s-t)*i/n for t,s in zip(a,b))
            for i in range(n):
                x,z = point(i)
                if not self.far:
                    self.box(T,x,y+h*.51,z,.166,h*.98,.166)
                self.bay(point(i),point(i+1),y,h,door and k==0 and i==(n-1)//2,glass)

    def flue(self,x,z,base,top,wide=False):
        w = .83 if wide else .5
        self.box('brick',x,(top+base)/2,z,w,top-base,.55)
        self.box(S,x,top-.29,z,w+.18,.15,.69)
        self.box('soot',x,top-.1,z,w*.84,.2,.41)
        if not self.far:
            for i in range(3):
                self.box('mortar',x,top-.48-i*.23,z,w+.045,.065,.595)
            if wide:
                for i in SIGNS:
                    self.box('terracotta',x+.19*i,top-.09,z,.29,.18,.46)


def corner(m):
    s,v = m.w,m.part
    r = s/2-.58
    large = s>10
    p = [(-1,1)]
    if v=='round':
        p += [(.29+.71*sin(i*pi/10),.29+.71*cos(i*pi/10)) for i in range(6)]
    elif v=='acuteWedge':
        p += [(-.34 if large else -.55,1),(1,-1)]
    elif v=='obtuse':
        p += [(-.07,1),(1,.49 if large else .29)]
    elif v=='turret':
        p += [(.21,1),(1,.21)]
    else:
        a = .32 if large else .47
        p += [(a,1),(1,a)]
    if v!='acuteWedge':
        p.append((1,-1))
    p.append((-1,-1))
    p = stretch(p,r)
    tower = v=='turret'
    n = 3 if large and not tower else 2
    height = 6 if tower else (7.1 if large else 6.26)
    for i in range(n):
        m.storey(p,i*height/n,height/n,'brick' if not i else 'plaster',not i,
                 skip=(1,) if tower else (),glass='frostedGlass' if i==1 else G)
    m.eave('slateRoof',stretch(p,1+.43/r),height,
           (1.18 if tower else 8.39-height),.35 if large else .18,.25)
    m.flue(-r*.56,-r*.36,height-.1,7.73 if tower else 9,large)
    if tower:
        x = r*.71
        rad = r*.405
        t = [(x+rad*cos(tau*i/10),x-rad*sin(tau*i/10)) for i in range(10)]
        m.turn('stone',x,x,[(0,rad*1.1),(.52,rad*1.1),(.68,rad),(6.75,rad)],10)
        for i in (2.9,6.49):
            m.turn(S,x,x,[(i,rad),(i+.18,rad*1.1),(i+.26,rad*1.1)],10)
        for k in (0,6,7,8,9):
            for y in (.57,3.35):
                m.bay(t[k],t[(k+1)%10],y,2.82,frame='bronze')
        m.turn('verdigrisCopper',x,x,[(6.69,rad*1.23),(7.03,rad),(8.63,.135)],10)
        m.turn(B,x,x,[(8.53,.12),(8.76,.175),(9,.038)],8)
    elif not m.far:
        # Fan brackets on the mitred faces.
        for a,b in pairs(p):
            m.rod(W,(a[0],height-.84,a[1]),(a[0]*1.105,height-.1,a[1]*1.105),.13)
            for i in range(4):
                m.box(S,a[0],.44+i*.38,a[1],.34 if i%2 else .47,.31,.38)


def row(m):
    n = int(m.part[-1])
    w = m.w
    # The deep lot breaks down into the street house and a lower service wing.
    front = {4:6.95,5:7.9,6:6.15}[w]
    h = m.h*(.76 if n==2 else .84)
    for back in (False,True):
        d = 11-front if back else front
        z = -5.5+d/2 if back else 5.5-d/2
        width = w-.88-(.67 if back else 0)
        x = (.27 if w==5 else -.25) if back else 0
        levels = n-1 if back else n
        step = h/n
        if back and n==2:
            step *= 1.24
        p = rect(x,z,width,d+.03)
        # Keep an adult-height entrance on the smallest four-storey frontage.
        ground = max(2.28,step)
        upper = (levels*step-ground)/max(1,levels-1)
        for i in range(levels):
            mat = ('brick' if w!=6 else 'wood') if i==0 else ('plaster' if i%2 else 'plasterLime')
            bottom = ground+(i-1)*upper if i else 0
            m.storey(p,bottom,upper if i else ground,mat,not (i or back),2.2 if w==5 else 2.54,
                     (0,) if back else (2,), 'glass' if (i+w)%2 else G)
        top = step*levels
        roof = rect(x,z,width+.58,d+.47)
        if back or w==5:
            m.eave('zincRoof' if back else 'slateRoof',roof,top,
                   (m.h-h)*(.54 if back else .82),.88,.073)
        else:
            m.eave('clayRoofTile' if w==6 else 'slateRoof',roof,top,(m.h-h)*.82,.085,.93)
        if back:
            m.flue(x+width*.24,z,top-.1,h+.39,w==6)
        else:
            m.flue(-width*.26,z-d*.26,h-.31,m.h,w==5)
    if w!=4:
        y = max(2.28,h/n)+.34
        m.box('wood',.21,y,5.78,w*.63,.163,.91)
        m.box(T,.21,y+.64,6.16,w*.63,.1,.12)
        if not m.far:
            for i in range(11):
                m.box('iron',.21+(i-5)*w*.061,y+.31,6.16,.054,.62,.063)
            for i in SIGNS:
                x = .21+i*w*.262
                m.rod(T,(x,y-.63,5.48),(x,y,6.14),.134)


def overhang(m):
    w,v = m.w,m.part
    span = v=='bridgeHouse'
    cliff = v=='cantileverCliff'
    d = 3.93 if cliff else 5.8
    level = 3.24 if span else 2.87
    if span:
        for i in SIGNS:
            x = i*(w/2-1.12)
            m.storey(rect(x,0,1.32,6.72),0,level,'stone',False,3,(1 if i<0 else 3,))
            for z in (-2.9,0,2.9):
                m.rod(T,(x,level-1.26,z),(x*.47,level-.06,z),.193)
                if not m.far:
                    m.box('iron',x,level-1.2,z,1.43,.18,.47)
    else:
        m.storey(rect(0,-3.47+d/2,w-(2 if cliff else 1.59),d),0,level,
                 'stone' if cliff else 'wood',True)
        count = 7 if w==9 else 5
        for j in range(count):
            x = (j/(count-1)-.5)*(w-2.18)
            m.rod(T,(x,.64 if cliff else 1.5,d-3.61),(x,level-.18,3.43),.19)
            if not m.far:
                m.box('iron',x,level-.24,3.25,.33,.24,.28)
                m.box(W,x,level-.14,0,.29,.28,7.45)
    m.storey(rect(0,0,w-1,6.94),level,5.6-level,'plaster',False,2.01)
    m.box(T,0,level-.085,0,w-.64,.19,7.38)
    m.eave('slateRoof',rect(0,0,w-.12,7.8),5.6,1.09,.84 if span else .28,.085)
    m.flue((-.26 if cliff else .27)*w,-1.26,5.46,7,w==9)
    if not m.far:
        for s in SIGNS:
            for j in range(6):
                z = (j-2.5)*1.3
                m.rod(W,(s*(w/2-.52),5.01,z),(s*(w/2-.12),5.54,z),.108)


def yard(m):
    w,v = m.w,m.part
    r = w/2-.41
    gate = v=='gateYard'
    shed = v=='shedYard'
    both = v=='courtWallU' or gate
    high = 2.22 if v=='courtWallL' else 1.85
    def wall(x,z,dx,dz):
        m.box('brick',x,high/2,z,dx,high,dz)
        m.box('mortar',x,high,z,dx+.12,.17,dz+.12)
        if not m.far:
            m.box('stone',x,.215,z,dx+.07,.43,dz+.07)
    def pier(x,z,h):
        m.box('mortar',x,h/2,z,.56,h,.56)
        m.box('clayRoofTile',x,h,z,.72,.21,.72)
        if not m.far:
            m.box('brick',x,.31,z,.67,.62,.67)
            m.box('wood',x,h-.22,z,.59,.125,.59)
    if not shed:
        wall(0,-r,2*r,.39)
        for s in SIGNS if both else (-1,):
            wall(s*r,0,.39,2*r)
            for j in range(4 if w>9 else 3):
                z = r*(1-2*j/(3 if w>9 else 2))
                pier(s*r,z,high+.23)
        if not both:
            pier(r,-r,high+.16)
            pier(r*.2,-r,high+.16)
    else:
        wall(-r,0,.39,2*r)
        wall(0,-r,2*r,.39)
        pier(-r,r,2.06)
        pier(-r,-r,2.06)
    if gate:
        opening = w*.34
        for s in SIGNS:
            wall(s*(r+opening/2)/2,r,r-opening/2,.39)
            pier(s*opening/2,r,3.12)
            if not m.far:
                for j in range(5):
                    m.box('wood',s*(opening/2-.25),.93+j*.32,r,.26,.24,.39)
                m.box('wood',s*(opening/2-.34),1.46,r,.14,2.92,.37)
                m.rod(T,(s*opening/2,2.28,r),(s*.36,3.07,r),.134)
        m.box('wood',0,3.06,r,opening+1.38,.32,.51)
        m.eave('clayRoofTile',rect(0,r,opening+2,1.56),3.31,.59,.92,.12)
    else:
        # Pottery kiln and awning share a rear wall with the yard.
        length = r*(1.86 if shed else 1.13)
        x,z = -r+.41+length/2,-r+1.68
        m.box('wood',x,1.27,z-.55,length,2.54,1.71)
        m.box('mortar',x,.15,z-.5,length+.15,.30,1.83)
        for s in SIGNS:
            m.box(T,x+s*(length/2-.15),1.31,z+1.62,.2,2.62,.2)
        m.box('wood',x,2.49,z+1.62,length+.21,.24,.21)
        m.loft('clayRoofTile',loop(rect(x,z,length+.45,3.91),2.57),
               loop(rect(x,z-1.38,length+.32,.53),3.43))
        m.flue(x-length*.26,z-.51,2.47,4)
        m.box('darkWood',x-.22,1.05,z+.35,1.18,2.1,.16)
        if not m.far:
            for s in SIGNS:
                m.rod(T,(x+s*(length/2-.15),1.81,z+1.62),
                      (x+s*(length/2-.95),2.53,z+1.62),.111)
                m.box('iron',x-.22,1+s*.67,z+.45,1.15,.1,.061)
            for i in range(4):
                m.box('wood',x+.33,.095+.19*i,z+2.15,2.16-i*.21,.19,.61)
        if not m.far:
            m.bay((x+.5,z+.305),(x+length/2,z+.305),0,2.5)
            for i in range(8):
                u = x+(i/7-.5)*length
                m.rod(T,(u,3.42,z-1.29),(u,2.6,z+1.91),.08)
            for i in range(3):
                m.turn('terracotta',x-.16+i*.52,z+2.11,
                       [(.76,.16),(.95,.226),(1.11,.123),(1.2,.13)],8)
    if not m.far and not gate:
        # A low woodworking bench and iron-bound tool chest.
        x = -r+1.18
        for i in SIGNS:
            for j in SIGNS:
                m.box('wood',x+i*.33,.433,r-1.59+j*.83,.14,.866,.16)
        m.box('wood',x,.911,r-1.59,.94,.108,2.23)
        m.box('wood',x,1.114,r-1.15,.61,.301,.78)
        for j in SIGNS:
            m.box('iron',x,1.129,r-1.15+j*.24,.628,.324,.057)
        m.box(B,x+.3,1.147,r-1.15,.07,.117,.124)
    if m.fine:
        for s in SIGNS if both else (-1,):
            for j in range(12):
                m.box('stone',s*r,high+.11,(j-5.5)*r/6,.56,.069,r/6-.045)
            for j in range(6):
                m.box('mortar',s*r,.6+j*.23,-r*.28,.44,.117,.82-j*.077)
        for j in range(9):
            m.box('clayRoofTile',(j-4)*r/4.7,high+.11,-r,r*.2,.093,.57)
        for i in range(3):
            m.turn('wood',r-.92,-r+1+i*.82,[(0,.31),(.45,.38),(.9,.31)],8)
            for y in (.13,.71):
                m.turn('iron',r-.92,-r+1+i*.82,[(y,.37),(y+.066,.37)],8)


def chimney(m):
    v,h = m.part,m.h
    n = 8 if m.far else (12 if m.small else 20)
    m.box('brick',0,.51,0,2.82,1.02,2.82)
    m.box('iron',0,1.05,0,3,.21,3)
    if v=='brickTall':
        m.turn('brick',0,0,[(1.13,1.32),(h*.26,1.08),(h-.57,.79),(h-.24,.95)],n)
        m.turn('soot',0,0,[(h-.3,.92),(h,.92),(h,.74),(h-.36,.71)],n)
        for j in range(3 if m.small else 7):
            f = .25+.68*j/(2 if m.small else 6)
            radius = 1.24-.39*f
            m.turn('iron',0,0,[(h*f,radius-.132),(h*f+.032,radius),(h*f+.17,radius)],n)
        if not m.far:
            for i in range(8):
                a = tau*i/8
                m.rod('copperPipe',(1.28*cos(a),1.1,1.28*sin(a)),
                      (1.13*cos(a),h*.25,1.13*sin(a)),.107,6)
    elif v=='coolingTower':
        profile = [(1.05,1.47),(h*.24,1.35),(h*.46,.96),(h*.66,.84),(h*.8,.92),(h-.22,1.21)]
        m.turn('mortar',0,0,profile,n)
        m.turn('soot',0,0,[(h-.27,1.22),(h,1.26),(h,1.08),(h-.36,1)],n)
        m.turn('brick',0,0,[(1.11,1.49),(h*.24,1.39)],n)
        if not m.far:
            for i in range(12):
                a = tau*i/12
                m.rod('iron',(1.44*cos(a),1.13,1.44*sin(a)),
                      (1.41*cos(a+.51),h*.24,1.41*sin(a+.51)),.11)
            for y,r in profile[1:-1]:
                m.turn('copperPipe',0,0,[(y-.07,r+.043),(y+.06,r+.043)],n)
    else:
        triple = v=='ironTriple'
        count = 3 if triple else 5
        radius = .605 if triple else .403
        for i in range(count):
            a = i*tau/count+pi/2
            x,z = .84*cos(a),.84*sin(a)
            top = h*(1-(i*.096 if triple else .045*((i*3)%5)))
            mat = 'iron' if triple or i%2 else 'copperPipe'
            sides = 6 if m.far else (8 if m.small else 12)
            m.turn(mat,x,z,[(1.13,radius),(top-.28,radius*.87)],sides)
            m.turn('soot',x,z,[(top-.31,radius),(top,radius)],sides)
            if not m.far:
                for j in range(2 if m.small else 6):
                    y = (top-.49)*(j+1)/(2 if m.small else 6)
                    m.turn('copperPipe' if triple else 'iron',x,z,
                           [(y,radius*1.04),(y+.115,radius*1.04)],sides)
        for y in (h*.31,h*.67):
            m.box(F,0,y,0,2.91,.184,2.91)
    if not m.far:
        if m.small:
            for j in range(3):
                x = -.97+j*.38
                m.turn('copperPipe',x,1.19,[(1.1,.123),(2.31+j*.38,.123)],8)
                m.rod('copperPipe',(x,2.26+j*.38,1.19),(x,2.26+j*.38,.44),.132,8)
                for y in (1.34,1.96):
                    m.turn('iron',x,1.19,[(y,.148),(y+.096,.148)],8)
        m.rod('copperPipe',(.5,1.1,1.31),(.5,h*.72,1.31),.097,8)
        for s in SIGNS:
            m.box('iron',s*.22,h*.389,1.41,.069,h*.64,.086)
        for i in range(12 if m.small else 38):
            y = h*(.105+.59*i/(11 if m.small else 37))
            m.box('iron',0,y,1.416,.52,.055,.09)
            if m.small and i%4==0:
                m.box(F,0,y,.98,.52,.104,.92)
            if m.fine and i%6==0:
                m.box(F,0,y,1.04,.52,.099,.85)


def vault(m,x,y,z,span,rise,width,depth,mat,segments=12):
    """Voussoirs between elliptical intrados and extrados, capped at both ends."""
    count = 6 if m.far else segments
    def pt(t,r):
        return (x+(span/2+r)*cos(t),y+(rise+r)*sin(t))
    for j in range(count):
        a,b = pi*j/count,pi*(j+1)/count
        outer = width*(1.21 if not m.far and j==count//2 else 1)
        section = [pt(a,0),pt(a,outer),pt(b,outer),pt(b,0)]
        # Cross section in XY is CCW viewed from the street.
        m.loft(mat if m.far or j%3 else S,*[[(u,v,k) for u,v in section]
                                           for k in (z-depth/2,z+depth/2)])


def cliff(m):
    w,v = m.w,m.part
    arcade = v=='arcadeTier'
    balcony = v=='balconyNiche'
    entrance = v=='cliffDoor'
    n = (3 if w==8 else 5) if not arcade else (2 if w==8 else 3)
    pitch = (w-.84)/n
    m.box('strataRock',0,3,.67,w-.15,6,1.34)
    m.box('basalt',0,.23,1.35,w,.46,2.7)
    m.box('stone',0,5.66,1.3,w,.42,2.6)
    if not m.far:
        for i in range(7):
            m.box('lichenRock' if i%3 else 'strataRock',0,.64+i*.79,.71,w,.58,1.17+.025*(i%3))
        for i in range(n*3):
            m.box(S,pitch*((i+.5)/3-n/2),5.92,1.76,pitch/3-.057,.16,1.86)
    for i in range(n+1):
        x = (i-n/2)*pitch
        if not entrance or i in (0,n):
            depth = 1.85 if arcade else .74
            m.box('stone',x,2.95,1+depth/2,.43,5.18,depth)
            if not m.far:
                for y in (.59,2.77,5.29):
                    m.box('basalt',x,y,1+depth/2,.61,.28,depth+.23)
                m.box('iron',x,2.45,depth+1.03,.18,3.26,.121)
        if i==n:
            break
        for j in range(2):
            if entrance and i==n//2 and not j:
                continue
            m.bay((x,1.34),(x+pitch,1.34),.42+2.47*j,2.44,
                  balcony and j and i==n//2,'frostedGlass' if i%2 else G,'iron',.56)
        if arcade:
            vault(m,x+pitch/2,3.84,2.18,pitch-.43,1.41,.27,1.42,'stone')
            if not m.far:
                m.rod('iron',(x+.14,4.91,2.6),(x+pitch-.14,4.91,2.6),.064)
        elif v=='stoneWindowRow':
            for j in range(2):
                m.box('blackwellShale',x+pitch/2,1.02+j*2.48,2,pitch-.03,.24,1.92)
                if not m.far:
                    vault(m,x+pitch/2,2.36+j*2.48,1.62,1.32,.4,.19,.41,'stone',8)
    if entrance:
        for s in SIGNS:
            m.box('basalt',s*1.29,1.48,2,.56,2.96,1.99)
            m.box('wood',s*.516,1.64,1.83,1.017,2.41,.39)
            if not m.far:
                for i in range(5):
                    m.box(S,s*1.29,.32+i*.58,2.52,.67,.52,1.05)
                    m.box('iron',s*.52,.62+i*.48,2.06,1.03,.085,.11)
        vault(m,0,2.81,2.02,2.03,1.28,.55,1.94,'stone',17)
        m.box('iron',0,2.98,1.77,2.12,.39,.29)
        for i in range(3):
            m.box('stone',0,.08+i*.151,2.21-.235*i,2.22,.16,1.58-i*.47)
    if balcony:
        m.box('stone',0,2.88,2.06,w-.67,.24,1.88)
        m.box('iron',0,3.92,2.92,w-.66,.116,.12)
        for i in range(n*2+1):
            x = pitch*(i-n)/2
            m.box('iron',x,3.44,2.92,.102,.98,.115)
            if not m.far:
                m.rod('basalt',(x,1.84,1.14),(x,2.8,2.88),.215)
                m.rod('iron',(x-.38,3.01,2.92),(x+.38,3.91,2.92),.054)
                m.rod('iron',(x+.38,3.01,2.92),(x-.38,3.91,2.92),.054)


def tree(m):
    v,r = m.part,m.w/2
    house = v=='hangingHouse'
    walk = v=='canopyWalk'
    nest = v=='crowNest'
    fork = v=='branchDeck'
    y = m.deck = .41 if house else 1.89 if nest else 1.63
    def leaf(x,h,z,size):
        for j in range(5):
            a = j*tau/5
            mid = (x+cos(a)*size*.57,z+sin(a)*size*.57)
            p = [(x,z),(mid[0]-sin(a)*.21*size,mid[1]+cos(a)*.21*size),
                 (x+size*cos(a),z+size*sin(a)),
                 (mid[0]+sin(a)*.21*size,mid[1]-cos(a)*.21*size)]
            m.slab('leaf',p,h-.04*j,.057)
    def rail(a,b,j):
        h = y+.79
        m.rod(W,(a[0],y-.2,a[1]),(a[0],h+.14,a[1]),.092,6)
        m.rod('ropeHemp',(a[0],h,a[1]),(b[0],h,b[1]),.065)
        if not m.far:
            m.turn('ropeHemp',*a,[(h-.19,.116),(h+.026,.112)],8)
            for f in (.33,.66):
                k = (a[0]*(1-f)+b[0]*f,a[1]*(1-f)+b[1]*f)
                m.rod(W,(k[0],y,k[1]),(k[0],h,k[1]),.048)
            if j%3==0:
                leaf(a[0],h-.16,a[1],.32)
    if walk or house:
        d = r*.44 if walk else r*.88
        m.box('cedarWood',0,y-.19,0,2*r,.22,2*d)
        boards = 16 if r==3 else 28
        if m.far:
            m.box('sylvaneFloorRing',0,y-.05,0,2*r,.1,2*d)
        else:
            for i in range(boards):
                m.box('sylvaneFloorRing',r*((i+.5)*2/boards-1),y-.05,0,
                      2*r/boards-.019,.1,2*d-.086*(i%3))
        for s in SIGNS:
            m.box('bark',0,y-.318,s*d*.76,2*r,.165,.231)
            for i in SIGNS:
                x,z = r*i*.77,d*s*.87
                if house:
                    m.rod('ropeHemp',(x,.19,z),(x*.57,2.99,z*.45),.078,8)
                else:
                    m.turn('bark',x,z,[(0,.38),(.27,.31),(2.89,.148)],8)
                    m.rod('bark',(x,.31,z),(x*.43,y-.12,z*.86),.186,6)
                    if not m.far:
                        leaf(x,2.82,z,.64)
                        m.rod('bark',(x,.71,z),(x*.96,1.51,-z*.4),.108)
            n = 4 if r==3 else 8
            for j in range(n):
                if house and s==1 and abs(j+.5-n/2)<1.18:
                    continue
                rail(((2*j/n-1)*r,s*d),((2*(j+1)/n-1)*r,s*d),j)
            m.box(W,r,y+.32,s*d,.138,.91,.154)
        if house:
            # Spreaders and suspension eyes above the eaves.
            for i in SIGNS:
                m.box('bark',i*r*.439,2.92,0,.173,.16,d*.93)
                for j in SIGNS:
                    m.turn('ropeHemp',i*r*.439,j*d*.39,[(2.81,.122),(3,.115)],8)
            m.box('bark',0,2.917,0,r*1.04,.16,.169)
            m.storey(rect(0,-.21*r,r*1.04,d),y,1.81,'sylvaneCarvedCedar',True,2.1)
            m.eave('cedarShingle',rect(0,-.21*r,1.29*r,d+.72),2.22,.67,.66,.13)
    else:
        n = 12 if r==3 else 16
        hole = r*.296 if v=='trunkRing' else .15
        def pos(i,f):
            a = tau*i/n
            radius = f*(1-.17*sin(3*a) if fork else 1)
            return radius*cos(a),radius*sin(a)
        if nest or fork:
            m.turn('bark',0,0,[(0,.65),(.37,.51),(y-.18,.32),(y,.25)],12)
        for j in range(n):
            a,b = pos(j,r-.26),pos(j+1,r-.26)
            p = [pos(j,hole),pos(j+1,hole),b,a]
            m.slab('cedarWood',p,y-.227,.227)
            if j not in ((0,n//2) if fork else (n//4,)):
                rail(a,b,j)
            if not m.far:
                m.rod('darkWood',(p[0][0],y-.035,p[0][1]),(a[0],y-.035,a[1]),.059)
                m.rod('sylvaneCarvedCedar',(a[0],y-.165,a[1]),(b[0],y-.165,b[1]),.145)
            if j%2==0 or nest:
                q = pos(j,hole+.067)
                foot = (q[0],.132,q[1])
                m.rod('bark',foot,(a[0],y-.16,a[1]),.174 if not fork else .245,6)
                if not m.far:
                    m.rod('ropeHemp',(a[0],y-.25,a[1]),(q[0],y-.67,q[1]),.056)
            if nest:
                q = pos(j,r*.52)
                t = pos(j+1,r*.52)
                m.loft('bark',loop([pos(j,r*.48),pos(j+1,r*.48),t,q],.63),
                       loop([pos(j,r-.49),pos(j+1,r-.49),b,a],y-.15))
                if not m.far:
                    m.rod('ropeHemp',(q[0],.71,q[1]),(t[0],.71,t[1]),.11,6)
                    m.rod('cedarWood',(q[0],.63,q[1]),(a[0],y-.18,a[1]),.075)
        if not (fork or nest):
            # Ring clear through the centre for a separate trunk asset.
            for j in range(n):
                a,b = pos(j,hole),pos(j+1,hole)
                m.rod('bark',(a[0],.134,a[1]),(b[0],.134,b[1]),.172)
        if fork:
            for j in (0,4,8):
                x,z = pos(j,r*.47)
                m.rod('bark',(0,.24,0),(x,y-.12,z),.295,8)
        if not m.far:
            for j in (2,5,n-2):
                x,z = pos(j,r-.24)
                leaf(x,y+.74,z,.49)


def lift(m):
    v,h = m.part,m.h
    timber = v=='winchTimber'
    mine = v=='mineHeadframe'
    cable = v=='cableWheel'
    cage = v=='cageTower'
    beams = 'wood' if timber else F
    roof = h-.4
    levels = 4 if h==12 else 9
    def post(i,s,f):
        return (i*(2-.8*f if mine else 2),.45+f*(roof-.51),
                s*(2-(1.4 if mine else .59 if cable else 0)*f))
    for i in SIGNS:
        for s in SIGNS:
            x,_,z = post(i,s,0)
            m.box('stone',x,.36,z,1,.72,1)
            m.rod(beams,post(i,s,0),post(i,s,1),.29,4)
            if m.fine:
                for j in range(levels+1):
                    a,b,d = post(i,s,j/levels)
                    m.box(R,a,b,d,.54,.22,.54)
        for j in range(levels):
            f,g = j/levels,(j+1)/levels
            sign = 1 if j%2 else -1
            m.rod(beams,post(i,sign,f),post(i,-sign,g),.133)
            if not m.far:
                m.rod('iron',post(i,-sign,f),post(i,sign,g),.108)
                m.rod(R,post(i,-1,g),post(i,1,g),.15)
                m.rod(R,post(1,i,g),post(-1,i,g),.142)
                a,b,d = post(i,0,(g+f)/2)
                m.box('iron',a,b,d,.36,.43,.39)
            if i<0 or (mine and j):
                m.rod(beams,post(sign,i,f),post(-sign,i,g),.139)
    # Motion groups have exclusive material slots, as in the old lift kit.
    if cage or mine:
        y = .27
        m.pivots.append(dict(part='cage',point=[0,y,0],axis=[0,1,0],materials=[W,'bronze']))
        for k in (0,2.61):
            m.box(W,0,k+y,0,2.19,.24,1.94)
        for s in SIGNS:
            for i in SIGNS:
                m.box('bronze',s*1.01,1.55,i*.88,.14,2.58,.14)
            if not m.far:
                for i in range(7):
                    m.box('bronze',s*1.01,1.55,(i-3)*.236,.073,2.58,.076)
                    m.box('bronze',(i-3)*.24,1.55,s*.88,.073,2.58,.076)
        m.box('iron',0,(h+1.3)/2,0,.081,h-4.32,.081)
    z = .04 if timber else .63 if mine else 1.18
    radius = 1.54 if cable else 1.11 if timber else .84
    cy = roof-radius-.33
    m.pivots.append(dict(part='winch' if timber else 'wheel',point=[0,cy,z],
                         axis=[0,0,1],materials=[B,'copper']))
    m.rod('iron',(0,cy,-1.88),(0,cy,1.92),.148,8)
    m.rod('copper',(0,cy,z-.44),(0,cy,z+.421),radius*(.64 if timber else .25),12)
    for s in SIGNS:
        depth = z+s*.31
        if m.far and s<0:
            continue
        def rim(i):
            a = tau*i/count
            return (radius*cos(a),cy+radius*sin(a),depth)
        count = 8 if m.far else 20
        for i in range(count):
            m.rod(B,rim(i),rim(i+1),.131,4 if m.far else 6)
            if i%2==0:
                m.rod('copper',(0,cy,depth),rim(i),.096)
    if not m.far:
        for j in range(20):
            x,y,_ = rim(j)
            m.rod('copper',(x,y,z-.34),(x,y,z+.34),.067,6)
    for s in SIGNS:
        m.box(beams,0,cy,s*(.56 if mine else 1.74),2.71 if mine else 4.26,.33,.26)
        if not m.far:
            m.box('iron',0,cy,s*(.57 if mine else 1.73),.64,.64,.38)
            m.rod('ropeHemp',(s*radius,cy,z),(s*radius,1,z),.055,6)
            m.box('iron',s*radius,1,z,.38,1.13,.36)
    if timber or cage:
        m.eave('cedarShingle' if timber else 'zincRoof',rect(0,0,4.92,4.88),roof,.3,.85,.22)
    else:
        m.box(R,0,roof,0,3.56 if mine else 4.5,.24,2.85 if mine else 4)
        m.box('iron',0,roof+.24,0,3.21 if mine else 4.48,.32,.71)
    if not m.far:
        for s in SIGNS:
            m.rod('iron',(-2.19,.33,s*.31),(-1.35 if mine else -2.19,roof,s*.31),.071)
        for j in range(int(h/.42)):
            y = .55+j*.41
            x = -2.19+(.84*y/h if mine else 0)
            m.box('wood',x,y,0,.123,.088,.77)


def gate(m):
    w,v = m.w,m.part
    red = 'lacquerRed'
    torii = v=='toriiRow'
    if torii or v=='sanmon':
        x = w*.316
        for z in ((-1.09,0,1.09) if torii else (-.87,.87)):
            for s in SIGNS:
                m.turn(red,s*x,z,[(0,.239),(5.05,.172)],8)
                m.turn('stone',s*x,z,[(0,.37),(.56,.33)],8)
                if not m.far:
                    for y in (.62,4.03,4.82):
                        m.turn('bronze',s*x,z,[(y-.1,.268),(y+.11,.268)],10)
                    for t in SIGNS:
                        m.box(W,s*x,4.93,z+t*.184,.52,.24,.21)
                    m.rod(red,(s*x,4.47,z),(s*(x+.48),5.02,z),.129)
            m.box(red,0,4.04,z,w*.876,.203,.185)
            m.box(red,0,4.61,z,.47,1.08,.157)
            m.box(T,0,5.01,z,w*.917,.316,.41)
            if torii:
                # Curved kasagi forms a shallow saddle beyond both columns.
                steps = 4 if m.far else 12
                for mat,y,d,h in [(red,5.12,.53,.27),(F,5.36,.68,.16)]:
                    rings = []
                    for j in range(steps+1):
                        f = 2*j/steps-1
                        rings.append([(w*f/2,y+f**4*.48+a*h,z+b*d/2)
                                      for a,b in [(0,-1),(1,-1),(1,1),(0,1)]])
                    m.loft(mat,*rings)
                if not m.far:
                    m.box(B,0,4.55,z+.094,.33,.61,.043)
                    for j in range(8):
                        def rope(i):
                            f = i/4-1
                            return (x*f,3.55+.42*f*f,z)
                        m.rod('ropeHemp',rope(j),rope(j+1),.069,6)
                        if j%2:
                            a,b,d = rope(j)
                            m.box('paper',a,b-.166,d,.112,.343,.062)
        if not torii:
            m.box('wood',0,4.56,0,w*.81,.85,1.94)
            for s in SIGNS:
                m.box(red,s*x,3.77,0,.36,.33,2.78)
                if not m.far:
                    for j in range(9):
                        m.box(red,w*(j-4)*.091,4.55,s*.996,.092,.83,.124)
                    for t in SIGNS:
                        m.turn('light',s*(x-.36),t*1.08,[(3.13,.081),(3.37,.21),(3.67,.126)],8)
                        m.box('bronze',s*(x-.36),3.81,t*1.08,.114,.39,.114)
                    m.box(B,0,4.55,s*1.079,.59,.64,.071)
            m.eave('yoimiBlackTile',rect(0,0,w,3),5.04,.86,.91,.12)
            if not m.far:
                for j in range(18):
                    for s in SIGNS:
                        u = w*(j/17-.5)
                        m.rod('glazedTile',(u,5.063,s*1.5),(u*.91,5.91,s*.18),.063,6)
        return
    bastion = v=='bastionGate'
    tunnel = v=='tunnelPortal'
    draw = v=='drawbridgeGate'
    clear = w*(.69 if tunnel else .55 if bastion else .611)
    y = 2.58 if tunnel else 3.31
    rise = 1.49 if tunnel else 1.23
    width = (w-clear)/2
    mat = 'basalt' if bastion else 'strataRock' if tunnel else 'retainAshlar'
    for s in SIGNS:
        x = s*(w+clear)/4
        m.box(mat,x,2.51,0,width,5.02,2.35)
        m.box('stone',x,.29,0,width+.055,.58,2.83)
        if not m.far:
            for j in range(7):
                m.box('stone' if j%2 else mat,x,(j+.5)*y/7,0,width+.047,y/7-.019,2.52)
            m.box(S,x,y,0,width+.111,.17,2.91)
        if draw or bastion:
            m.box('brick',x,5.31,0,width,.72,2.51)
            for z in (-.94,0,.94):
                m.box(mat,x,5.79,z,width,.42,.58)
            if not m.far:
                for t in SIGNS:
                    for h in (1.79,4.25):
                        m.box('soot',x,h,1.24*t,.18,.71,.191)
                        m.box('iron',x,h+.157,1.344*t,.44,.074,.078)
        if draw:
            m.rod('iron',(x,4.81,1.32),(x,.34,2.69),.103,8)
            if not m.far:
                for j in range(10):
                    m.box(R,x,.34+j*.45,2.69-j*.138,.227,.184,.234)
        if not (tunnel or bastion or draw):
            for t in SIGNS:
                m.turn('marble',x,1.24*t,[(0,.31),(.46,.31),(.61,.22),(4.49,.184),(4.68,.31)],8)
                if not m.far:
                    for j in range(4):
                        m.turn(B,x,1.24*t,[(4.22+j*.123,.26),(4.28+j*.123,.26)],10)
    # Solid spandrel fills the arch shoulders without blocking the passage.
    segments = 6 if m.far else 17
    for i in range(segments):
        def soffit(j):
            a = pi*j/segments
            return clear*.5*cos(a),y+.068+rise*sin(a)
        a,b = soffit(i),soffit(i+1)
        q = [b,a,(a[0],4.99),(b[0],4.99)]
        m.loft(mat,*[[(x,h,z) for x,h in q] for z in (-1.174,1.174)])
    vault(m,0,y,0,clear,rise,.304,2.85,'stone',17)
    m.box(S,0,5.03,0,w+.07,.199,2.73)
    if not m.far and (tunnel or draw or bastion):
        # Recessed hinge shoes and separate ashlar corners on the return walls.
        for s in SIGNS:
            for t in SIGNS:
                for j in range(6):
                    m.box('weatheredStone',s*(w*.5-.127),.81+j*.614,t*1.14,
                          .386 if j%2 else .449,.494,.438 if j%2 else .323)
                if tunnel:
                    m.box('iron',s*(clear/2+.16),2.49,t*1.37,.185,2.36,.132)
                    for j in range(6):
                        m.box('copper',s*(clear/2+.16),1.58+j*.392,t*1.45,.104,.087,.107)
                else:
                    for j in range(3):
                        px,py = s*(clear/2+.112),.89+j*.714
                        m.box('iron',px,py,t*1.342,.247,.142,.32)
                        m.turn('bronze',px,t*1.437,[(py-.13,.098),(py+.13,.098)],8)
        if bastion:
            for i in range(7 if w==4 else 13):
                x = (i-(3 if w==4 else 6))*.295
                m.box('iron',x,y+.96,0,.106,1.27,.12)
                m.turn('iron',x,0,[(y+.03,.019),(y+.39,.138)],4)
            m.box('iron',0,y+.49,0,clear,.138,.174)
    if tunnel:
        for j in range(5):
            m.box('lichenRock',w*(j-2)/5,5.38,0,w*.204,.86+.21*sin(2*j),2.43+.23*cos(j))
        if not m.far:
            for j in range(9):
                m.box('iron',0,4.18,-1.11+j*.277,clear,.187,.088)
                m.box('basalt',w*(j-4)/9,5.11,1.3,w/10,.47,.52)
    elif draw:
        m.box('wood',0,.095,1.36,clear,.19,2.84)
        if not m.far:
            for j in range(11):
                m.box('wood',0,.216,.081+j*.255,clear,.065,.232)
            for s in SIGNS:
                m.box('iron',s*clear*.46,.25,1.4,.118,.12,2.81)
                m.box('iron',s*clear*.49,.27,2.69,width+.19,.18,.16)
    elif bastion:
        for i in range(3):
            m.box('stone',clear*(i-1)/3,5.35,0,clear*.196,.51,2.46)
    else:
        m.box('marble',0,5.37,0,w,.67,2.44)
        m.box(S,0,5.83,0,w+.21,.34,2.93)
        for t in SIGNS:
            m.box(B,0,5.42,t*1.26,w*.36,.32,.121)
            if not m.far:
                for i in range(13):
                    m.box('marble',w*(i-6)/13,5.68,t*1.36,.166,.31,.23)


BUILD = dict(cornerBuilding=(corner,'cornerHouse'),rowhouseNarrow=(row,'redBrick.t2'),
             overhangHouse=(overhang,'nagaya.t2'),backyardWorkshop=(yard,'machiya'),
             chimneyStack=(chimney,'forgeFlue'),cliffDwelling=(cliff,'stoneArchway.t2'),
             treeDeck=(tree,'canopyJoint'),liftShaft=(lift,'lift.t2'),shrineGate=(gate,'stoneGate'))


def geometry(spec,far):
    m = Model(spec,far)
    BUILD[spec['family']][0](m)
    return m


def triangle_count(m):
    return sum(len(face)-2 for verts,faces in m.groups.values() for face in faces)


def bounds(points):
    axes = list(zip(*points))
    return list(map(min,axes)),list(map(max,axes))


def write_level(spec,far):
    c.reset()
    m = geometry(spec,far)
    low,high = bounds(p for vs,fs in m.groups.values() for p in vs)
    dims = spec['dims']
    scale = [d/(b-a) for d,a,b in zip(dims,low,high)]
    zoffset = {'ground-front-center':-m.d,'ground-center':-m.d/2,
               'wall-back-center':0}[spec['anchor']]
    offset = (-m.w/2,0,zoffset)
    def fit(p):
        return [(x-a)*s+t for x,a,s,t in zip(p,low,scale,offset)]
    for key,(verts,faces) in m.groups.items():
        # Opposite directed edge pairs close every solid, including soffits.
        edges = Counter((i,j) for face in faces for i,j in pairs(face))
        assert all(i!=j and count==edges[j,i]==1 for (i,j),count in edges.items())
        c.mesh(key,[fit(v) for v in verts],faces,key)
    for pivot in m.pivots:
        pivot['point'] = [round(x,6) for x in fit(pivot['point'])]
    mount = {} if m.deck is None else dict(deckY=round(fit((0,m.deck,0))[1],6))
    file = spec['lod1' if far else 'file']
    path = OUT/file
    result = c.export_glb(path,name=spec['id'],max_bytes=1500000,ao_samples=8 if far else 16)
    assert result['triangles']==triangle_count(m),(file,result,triangle_count(m))
    meta = dict(file='v4_houses/'+file,bytes=result['bytes'],dimensions=dims,
                materials=result['materials'],sha256=sha256(path.read_bytes()).hexdigest())
    return meta,result['triangles'],mount,m.pivots


def verify(spec,entry):
    """Read real vertex streams and indices back, independently of exporter bounds."""
    key = spec['id']
    assert entry['part'] is None and entry['anchor']==spec['anchor']
    w,h,d = spec['dims']
    z = {'ground-center':-d*.5,'ground-front-center':-d,'wall-back-center':0}[entry['anchor']]
    if spec['walk']=='deck':
        assert 0 < entry['mount']['deckY'] < h
    if spec['family']=='liftShaft':
        assert entry['pivots']
    for level in ('lod0','lod1') if spec['lod1'] else ('lod0',):
        row = entry if level=='lod0' else entry[level]
        raw = (ARCH/row['file']).read_bytes()
        assert len(raw)==row['bytes']<=1500000 and sha256(raw).hexdigest()==row['sha256']
        magic,version,size,length,chunk = struct.unpack_from('<4sIII4s',raw)
        assert (magic,version,size,chunk)==(b'glTF',2,len(raw),b'JSON')
        doc = json.loads(raw[20:20+length])
        assert doc['nodes'][0]['name']==key
        def data(i):
            acc = doc['accessors'][i]
            view = doc['bufferViews'][acc['bufferView']]
            start = 28+length+view['byteOffset']
            return raw[start:start+view['byteLength']]
        points = []
        count = 0
        for prim in doc['meshes'][0]['primitives']:
            attrs = prim['attributes']
            v = list(struct.iter_unpack('<fff',data(attrs['POSITION'])))
            normals = list(struct.iter_unpack('<fff',data(attrs['NORMAL'])))
            points.extend(v)
            assert all(doc['accessors'][i]['count']==len(v) for i in attrs.values())
            idx = prim['indices']
            fmt = 'H' if doc['accessors'][idx]['componentType']==5123 else 'I'
            for a,b,k in struct.iter_unpack('<'+fmt*3,data(idx)):
                assert max(a,b,k)<len(v) and len({a,b,k})==3
                normal = (Vector(v[b])-Vector(v[a])).cross(Vector(v[k])-Vector(v[a]))
                assert normal.length>1e-10 and normal.dot(Vector(normals[a]))>0,(key,a,b,k)
                count += 1
        assert count==entry['triangles'][level],key
        assert sorted(a['name'] for a in doc['materials'])==row['materials']
        for pivot in entry['pivots']:
            assert set(pivot['materials'])<=set(row['materials'])
        low,high = bounds(points)
        assert max(abs(x-y) for x,y in zip(low+high,[-w/2,0,z,w/2,h,z+d]))<.00002,key
        assert row['dimensions']==[w,h,d]
    t = entry['triangles']
    assert (5*t['lod1']<=2*t['lod0']) if spec['lod1'] else (t['lod0']<=1500), (key,t)


def main():
    specs = [s for s in json.loads(SPEC.read_bytes())['assets'] if s['family'] in BUILD]
    assert len(specs)==79 and sum(bool(s['lod1']) for s in specs)==71
    assets = {}
    for s in specs:
        key = s['id']
        near = triangle_count(geometry(s,False))
        far = triangle_count(geometry(s,True)) if s['lod1'] else 0
        assert far*5<=near*2 and (far or near<=1500),(key,near,far)
    if '--counts' in sys.argv:
        return
    for s in specs:
        key = s['id']
        entry,n,mount,pivots = write_level(s,False)
        entry.update(part=None,family=s['family'],tier=2,variant=s['variant'],anchor=s['anchor'],
                     walk=s['walk'],collider=s['collider'],mount=mount,lights=[],pivots=pivots,
                     triangles=dict(lod0=n),usedBy=[],fallback='arch.'+BUILD[s['family']][1])
        if s['lod1']:
            entry['lod1'],entry['triangles']['lod1'],mount1,pivots1 = write_level(s,True)
            assert mount==mount1 and pivots==pivots1,(key,mount,mount1,pivots,pivots1)
        verify(s,entry)
        print(key,entry['triangles'],entry['bytes'],flush=True)
        assets[key] = entry
    INDEX.parent.mkdir(exist_ok=True)
    INDEX.write_text(json.dumps(dict(version=1,kit='arch',up='+Y',front='+Z',assets=assets),indent=2,allow_nan=False)+'\n',
                     encoding='utf-8')
    stored = json.loads(INDEX.read_bytes())['assets']
    assert len(stored)==79
    paths = [row['file'] for e in stored.values() for row in ([e,e['lod1']] if 'lod1' in e else [e])]
    assert len(paths)==len(set(paths))==150
    assert {p.name for p in OUT.glob('*.glb')}=={Path(p).name for p in paths}
    for s in specs:
        verify(s,stored[s['id']])
    print('A1H: verified',Counter(s['family'] for s in specs),flush=True)


if __name__=='__main__':
    main()
