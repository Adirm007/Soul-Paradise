"""Blender 4.5 LTS • v4 地貌件。项目根目录执行
blender --background --python tools/blender/nature_landform_v4.py
所有边缘件的安装线是 (x,0,0)，崖脚深度另加 0.30 m。其余件以底面中心为原点。
"""
import hashlib
import json
from math import cos, sin, pi, tau, exp, sqrt
from pathlib import Path
import random
import sys

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy
import common as c
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = HERE.parents[1]
SPEC = ROOT / "docs/v4-map-overhaul/design-spec/data/assets.v4.json"
OUT = ROOT / "web/world/scene-assets/models/nature/v4_landform"
MANIFEST = HERE / "v4_manifests/nature_landform.json"
BURIED = .30
EDGES = {"cliffFace", "slopeSkirt", "shoreline"}


def between(a, b, t):
    return a + (b-a)*t


class Sculpt:
    """Construct closed solids in game space. Give each face its own strata key."""
    def __init__(self, spec, seed, far):
        self.spec = spec
        self.w, self.h, self.d = spec["dims"]
        self.kind = spec["variant"]
        self.size = spec["size"]
        self.far = far
        self.rng = random.Random(seed)
        self.key = seed % 193
        self.points = []
        self.faces = []
        self.mats = []

    def vertex(self, p):
        self.points.append(Vector(p))
        return len(self.points)-1

    def face(self, mat, *ids):
        # Split the warped faces explicitly so AO, UV and normals see the same facets.
        for a, b in zip(ids[1:], ids[2:]):
            self.faces.append((ids[0], a, b))
            self.mats.append(mat)

    def loft(self, rings, sides, top=None, bottom=None):
        """Positive winding around extrusion axis, sealed even on fractured end cuts."""
        n = len(rings[0])
        rows = [[self.vertex(p) for p in ring] for ring in rings]
        for i, (lo, hi) in enumerate(zip(rows, rows[1:])):
            for j in range(n):
                k = (j+1) % n
                self.face(sides[i], lo[j], lo[k], hi[k], hi[j])
        for ring, mat in ((rows[0][::-1], bottom or sides[0]), (rows[-1], top or sides[-1])):
            center = self.vertex(sum((self.points[i] for i in ring), Vector())/n)
            for a, b in zip(ring, ring[1:]+ring[:1]):
                self.face(mat, a, b, center)

    def rock(self, xyz, radii, mat, skin=None, n=6, shape='chip', lean=(0, 0), seam=None):
        """Faulted sections with aligned cleavages, crust and oblique split plane.
        Radii are horizontal half axes and full height, xyz is the foot."""
        x, y, z = xyz
        a, h, b = radii
        r = self.rng.uniform
        phase = r(-.5,.5)
        irregularity = .06 if shape == 'column' else .19
        outline = []
        for j in range(n):
            t = phase+tau*(j+r(-.09,.09))/n
            f = r(1-irregularity, 1+irregularity)
            outline.append((f*cos(t), -f*sin(t), r(-.055,.055)))
        profile = {
            'chip': [(0,.85),(.64,1),(.89,.64)],
            'flake': [(0,1),(.9,.67)],
            'column': [(0,1),(.12,1.05),(.58,.94),(.62,.91),(.87,.96),(.94,.83)],
            'crag': [(0,.92),(.26,1),(.31,.88),(.61,.93),(.66,.83),(.82,.77),(.91,.56)],
            'tooth': [(0,.97),(.24,.82),(.38,.61),(.45,.65),(.8,.25),(.96,.046)],
            'fang': [(0,.04),(.42,.41),(.72,.58),(.84,.84),(1,1)],
            'bank': [(0,.9),(.41,1),(.68,.91),(.89,.63),(.98,.32)]
        }[shape]
        tilt = r(-.085,.085) if shape in ('crag','chip','flake') else .02
        rings = []
        for t, radius in profile:
            ring = []
            for u,v,dy in outline:
                f = radius*r(.96,1.04)
                yy = t + (dy+u*tilt)*t*(.25 if shape in ('fang','bank') else 1)
                ring.append((x+lean[0]*t+a*f*u, y+h*yy, z+lean[1]*t+b*f*v))
            rings.append(ring)
        sides = [mat]*(len(profile)-1)
        if seam:
            sides[len(sides)//2] = seam
        if skin and len(sides)>1:
            sides[-1] = skin
        self.loft(rings, sides, skin)

    def vein(self, path, radius, mat, sides=4):
        """Tapered angular sweep for roots, mineral seams, reeds and water crests."""
        pts = list(map(Vector, path))
        rings = []
        for i,p in enumerate(pts):
            tangent = (pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
            if not i:
                normal = min((c.FRONT,c.UP,c.RIGHT), key=lambda axis: abs(axis.dot(tangent)))
            if abs(normal.dot(tangent))>.998:
                normal = normal.cross(tangent) if abs(normal.dot(tangent))<.9999 else (
                    c.UP if abs(tangent.y)<.87 else c.RIGHT)
            normal = (normal-tangent*normal.dot(tangent)).normalized()
            side = tangent.cross(normal)
            f = radius[i] if isinstance(radius, list) else radius
            rings.append([p + (normal*cos(j*tau/sides)+side*sin(j*tau/sides))*f
                          for j in range(sides)])
        self.loft(rings, [mat]*(len(path)-1))

    def block(self, xyz, size, mat, cap=None, cut=0, yaw=0, lean=0):
        """Dressed stone with individually chipped arrises and a sheared fracture."""
        x,y,z = xyz
        w,h,d = size
        r = self.rng.uniform
        rings = []
        outline = [(1,.73), (1,-.81), (.75,-1), (-.82,-1),
                   (-1,-.67), (-1,.86), (-.71,1), (.77,1)]
        chips = [(u*r(.94,1), v*r(.94,1), (u+r(-.5,.5))*cut) for u,v in outline]
        for t,f in [(0,1),(.84,1),(1,.89)]:
            row = []
            for u,v,dy in chips:
                a,b = w*u*f/2, d*v*f/2
                row.append((x+a*cos(yaw)+b*sin(yaw)+lean*t, y+h*t*(1+dy),
                            z+b*cos(yaw)-a*sin(yaw)))
            rings.append(row)
        self.loft(rings, [mat, cap or mat], cap)

    def build(self):
        edge = self.spec["family"] in EDGES
        if not edge:
            # Center the measured footprint, independent of seed, erosion and leaning.
            lo,hi = [Vector(list(map(fn, zip(*self.points)))) for fn in (min,max)]
            center = (lo+hi)/2
            center.y = lo.y
            scale = [min(1, bound/(hi[i]-lo[i])) for i,bound in enumerate((self.w,self.h,self.d))]
            for p in self.points:
                for j in range(3):
                    p[j] = (p[j]-center[j])*scale[j]
        names = sorted(set(self.mats))
        assert set(names) <= set(self.spec["materials"]), (self.spec["id"],names)
        obj = c.mesh(self.spec["id"], self.points, self.faces, names[0])
        for mat in names[1:]:
            obj.data.materials.append(c.material(mat))
        for poly, name in zip(obj.data.polygons, self.mats):
            poly.material_index = names.index(name)
        return obj


def embankment(s, nx, levels, sample, strata):
    """One continuous mantle with two returns, vertical toe, soffit and full rear.
    The flat installation edge and the buried perimeter stay invariant at both LODs.
    """
    w,h,d = s.w,s.h,s.d
    rows = []
    for j,t in enumerate(levels):
        row = []
        for i in range(nx+1):
            u = 2*i/nx-1
            x = w*u/2
            if j == 0:
                p = (x,0,0)
            elif j == len(levels)-1:
                p = (x,-h-BURIED,d)
            elif j == len(levels)-2:
                p = (x,-h,d)
            else:
                p = sample(x,u,t)
            row.append(s.vertex(p))
        if j:
            last = rows[-1]
            for i in range(nx):
                mat = strata(i,j,2*(i+.5)/nx-1,t)
                s.face(mat, last[i],row[i],row[i+1],last[i+1])
        rows.append(row)
    back = [s.vertex((w*(i/nx-.5),-h-BURIED,0)) for i in range(nx+1)]
    base = strata(0,1,0,.5)
    for i in range(nx):
        s.face(base, back[i],back[i+1],rows[-1][i+1],rows[-1][i])
    # Returns track every fold (including overhangs); all rear edges are shared.
    rim = list(rows[0])
    for i in (nx,0):
        rear = [rows[0][i]]
        for row in rows[2:-1]:
            x,y,z = s.points[row[i]]
            rear.append(s.vertex((x,y,0)))
        for j in range(1,len(rows)-1):
            a,b = rows[j][i], rows[j+1][i]
            ids = (rear[j-1],a,b,(rear+[back[i]])[j])
            s.face(base, *(ids if i==nx else ids[::-1]))
        rim.extend(rear[1:] if i else rear[:0:-1])
        if i:
            rim.extend(back[::-1])
    middle = s.vertex((0,-h/2,0))
    for a,b in zip(rim,rim[1:]+rim[:1]):
        s.face(base, middle,a,b)
    return BVHTree.FromPolygons(s.points,s.faces,all_triangles=True)


def cliff(s):
    h,k,p = s.h,s.kind,s.key
    r = s.rng.uniform
    # Vertical joints cross the dipping beds. The cave is a deep blind recess;
    # rock remains behind it even at the lowest water level.
    beds = 5 if h==6 else 7 if h==12 else 9
    steps = 2 if s.far else 4
    levels = [None,0]
    for i in range(beds):
        levels.extend((i+t)/beds for t in ((.79,1) if s.far else (.12,.66,.81,1)))
    levels.append(None)

    def section(x,u,t):
        a = abs(u)
        fade = 1-u*u
        phase = (t*beds)%1
        split = .16*cos(5*x+.37*sin(12*t)+p)+.089*sin(10*x-2*t)
        z = 2.04 + .54*t + .22*sin(16*t+p)
        if k=='concave':
            z += 1.02*(a**1.3-.48)
        if k=='convex':
            z += 1.02*(.48-a**1.5)
        if k=='cave':
            q = (u/.61)**2+(max(0, .93-t)/min(.5,5.7/h))**2
            z = 2.8 - 2.37/(1+exp(min(20,12*(q-.86)))) + .25*exp(-10*(q-1.12)**2)
        if k=='ledge':
            z = 1.15 + 1.72/(1+exp(48*(.55-t))) + .28*sin(9*t+p)
        if k=='overhang':
            z = 1.28 + 1.64/(1+exp(25*(t-.38))) + .17*sin(8*t)
        z += split + .14*sin(1.9*x+p+4*t) + (.21 if .1<phase<.89 else -.09)
        z = between(z,1.85+.79*t,a**12)
        dip = sin(pi*t)*fade*(.14*sin(1.4*x+p)+.25*u+.09*sin(4*t+x))
        return x,-h*(t+dip/beds),min(3.61,max(.21,z))

    def layer(i,j,u,t):
        if j==1:
            return 'moss' if abs(u)<.68 or i%3 else 'lichenRock'
        if j==2 or (j>2 and j%steps==0 and sin(p+u*4+j)>.77):
            return 'lichenRock'
        if j==len(levels)-1 or (j-1)%steps==0:
            return 'ochreCliff'
        return 'strataRock'

    mantle = embankment(s, 10 if s.far else 24, levels,section,layer)

    def joint(x,t):
        _,y,_ = section(x,x/4,t)
        return mantle.ray_cast((x,y,5),-c.FRONT)[0]
    # Talus fans at the waterline. Keep the large corner stones at both distances.
    for i in range(8 if s.far else 18):
        x = -3.11 + (i%8)*.875 + r(-.11,.11)
        scale = r(.37,.55) if i<8 else r(.14,.29)
        z = (2.91 if i<8 else 3.54)+r(-.12,.08)
        if k=='cave' and abs(x)<1.64:
            scale *= .33
        s.rock((x,-h-.19,z),(scale,scale*r(1.21,2.54),scale*.84),
               'ochreCliff','lichenRock',5 if s.far else 6,'flake' if s.far else 'chip')
    # Bands of turf, embedded into the profile at ledge height.
    for i in range(6 if s.far else 15):
        x = r(-3.31,3.31)
        t = .04 if i<6 else (.57 if k=='ledge' else r(.21,.89))
        _,y,z = joint(x,t)
        half = min(.32, .8*(4-z), .69*(z-.05))
        length = min(-y*.85,r(.22,.59))
        s.rock((x,y-length*.48,z-.05),(r(.24,.54),length,half),
               'lichenRock','moss',5,'flake' if s.far else 'chip')
    if not s.far:
        for i in range(8):
            x = (i-3.5)*.87 + r(-.1,.1)
            t = .035+r(0,.07)
            _,y,z = joint(x,t*.48)
            s.rock((x-.09,2*y,z-.04),(.25,-y,min(.31,.71*(4-z))),'moss','moss',5,'fang',(.09,.04))


def skirt(s):
    shore = s.spec['family']=='shoreline'
    k,w,d,h,p = s.kind,s.w,s.d,s.h,s.key
    r = s.rng.uniform
    # Top, subsoil, damp strip, toe. Keep soil and salt bands local to each biome.
    palette = {
        'earth': ('rootLoam','mud','rootLoam','mud'),
        'scree': ('ash','mud','ash','rootLoam'),
        'rootMat': ('rootLoam','mud','mud','rootLoam'),
        'snowDrift': ('driftSnow','driftSnow','driftSnow','ash'),
        'sand': ('tidalSand','tidalSand','tidalSand','mud'),
        'ash': ('ash','ash','rootLoam','mud'),
        'bank': ('fenMud','riverPebble','tidalWet','fenMud'),
        'pebble': ('riverPebble','riverPebble','tidalWet','tidalWet'),
        'tidePool': ('riverPebble','tidalWet','tidalWet','fenMud'),
        'reedBank': ('fenMud','fenMud','tidalWet','riverPebble'),
        'iceEdge': ('iceCrack','iceCrack','tidalWet','riverPebble'),
        'lavaRim': ('lavaGlass','lavaGlass','riverPebble','lavaGlass')
    }[k]
    top,soil,wet,toe = palette

    def section(x,u,t):
        wave = sin(t*pi)*(1-u*u)
        bend = .047*sin(2*x+p+3*t)+.025*sin(5*x-3*t)
        profile = {'snowDrift':-.16,'sand':.03,'ash':.12,'bank':.091,
                   'iceEdge':-.14,'lavaRim':-.08,'tidePool':.16}.get(k,0)
        if k=='sand':
            bend += .042*sin(16*t+x+p)
        if k=='scree':
            bend += .04*sin(33*t+4*x)
        if k=='tidePool':
            bend += .038*cos(t*11+x)
        y = -h*(t+wave*(profile+bend))
        return (x,y,d*(.046+.954*t))
    levels = [None,0,.08,.17,.29,.39,.52,.65,.71,.79,.86,.93,1,None]
    def layer(i,j,u,t):
        if t is None:
            return toe
        if t<.17+.07*cos(u*7+p):
            return top
        if t>.89+.05*sin(u*8):
            return toe
        if t>.68+.08*cos(u*11+p):
            return wet
        return soil
    mantle = embankment(s, 20 if w>6 else 14, levels, section, layer)

    def at(x,t):
        return mantle.ray_cast((x,1,d*(.046+.954*t)),-c.UP)[0]

    if k=='rootMat':
        for i in range(5):
            x = -2.2+i*1.03
            path = [at(x+.22*sin(i+5*t+p),t) for t in (.1,.22,.33,.56,.72,.87)]
            s.vein(path,[.057,.143,.117,.084,.048,.012],top,5)
            s.vein([path[2],at(x-.21,.44),at(x-.4,.61)],[.083,.049,.006],top)
    if k=='reedBank':
        for i in range(7 if w>6 else 5):
            x = r(.11,.82)*w-w/2
            for j in range(4 if w>6 else 6):
                base = at(x+r(-.18,.18),r(.58,.83))
                length = min(-base.y*.92,r(.23,.71))
                blade = Vector((r(-.25,.23),length,r(.03,.22)))
                s.vein([base-c.UP*.1,base+blade*.59,base+blade+Vector((.07,0,0))],
                       [.028,.041,.004],soil if j%4 else 'riverPebble',3)
    if k=='tidePool':
        for i in range(3 if w>6 else 2):
            x = w*((i+.45)/(3 if w>6 else 2)-.5)
            _,y,z = at(x,.62)
            # Low horizontal lens, with a broken stone sill on its seaward side.
            s.rock((x,y-.39,z),(.99,.47,.74),'fenMud','tidalWet',11,'flake')
            for j in range(5):
                a = .22+j*.67
                s.rock((x+.83*cos(a),y-.4,z+.54*sin(a)),(.37,.54,.31),
                       wet,top,5,'chip')
    count = {'scree':34,'pebble':32,'reedBank':8,'rootMat':10,
             'tidePool':8,'sand':11}.get(k,18)
    for i in range(count):
        x = r(-w/2+.49,w/2-.49)
        t = r(.21,.86)
        _,y,z = at(x,t)
        radius = min(.35,r(.09,.38), (d-z)*.92)
        height = min(radius*r(.92,1.67),.93*abs(y),h+y+.23)
        shape = 'chip'
        if k in ('sand','snowDrift'):
            shape = 'bank'
            height *= .78
        if k in ('iceEdge','lavaRim'):
            shape = 'column' if i%2 else 'chip'
            height = min(height*1.77,-y*.98)
        if k in ('pebble','scree') and i%2:
            shape = 'flake'
        s.rock((x,y-height*.53,z),(radius,height,radius*.77),
               wet if t>.64 else soil, top if i%3 else toe,5,shape,
               (.056 if k=='iceEdge' else 0,0))


def rock_group(s):
    k = s.kind
    r = s.rng.uniform
    grade = ('s','m','l').index(s.size)
    factor = (.61,.82,1)[grade]
    phase = s.key*.35
    if k=='basaltColumns':
        # An irregular organ pipe cluster on a staggered hexagonal lattice.
        coords = [(0,0),(-1,0),(1,0),(-.5,.868),(.5,.868),(-.5,-.868),(.5,-.868),
                  (1.5,-.868),(-1.5,.868),(0,1.736),(1,1.736),(-1,-1.736)]
        for i,(x,z) in enumerate(coords[:8+2*grade]):
            height = factor*(1.95 if not i else r(.52,1.79)-z*.16)
            s.rock((x*.58,0,z*.58),(.344,height,.33),'basalt',
                   'strataRock' if i%3 else 'granite',6,'column',(.07*height,.04),'granite')
    elif k=='reef':
        # Table corals grow on branching chalk fans, against a dark exposed reef.
        s.rock((0,0,0),(1.24,.52,.92),'basalt','sandstone',10,'crag')
        for i in range(4+grade):
            a = i*2.4+phase
            x,z = .77*cos(a),.62*sin(a)
            y = factor*r(.73,1.58)
            joint = Vector((x,y*.66,z))
            s.vein([(x*.63,.18,z*.68),joint,(x*.86,y,z+.1)],[.17,.121,.082],'sandstone',5)
            s.rock((x*.86,y-.08,z+.1),(.46,.19,.33),'sandstone','strataRock',7,'chip')
            for sign in (-1,1):
                twig = joint+Vector((.19*sign,.16,.16*sign))
                s.vein([joint,twig,twig+c.UP*.22],[.085,.061,.031],'sandstone',4)
    elif k=='stalagmite':
        for i in range(9+grade):
            t = i*2.399+phase
            a = .31*sqrt(i)*factor
            height = factor*(2 if not i else r(.41,1.86))
            b = .11+.15*height
            s.rock((a*cos(t),0,a*sin(t)),(b,height,b*.91),'strataRock',
                   'sandstone',7,'tooth',(.11*cos(t),.14*sin(t)),'granite')
    elif k=='moraine':
        for i in range(7+grade):
            x = (i-3.5)*.31
            z = .32*cos(3*x+phase)
            b = r(.35,.59)
            s.rock((x,0,z),(b,factor*r(.57,1.8),b*.91),'granite','ice',
                   6,'crag',(.16,.13),'strataRock')
            s.rock((x,0,z+.51),(.21,.6*factor,.43),'ice','ice',5,'tooth',(.24,.17))
    elif k=='rubble':
        for i in range(25+grade*4):
            a = i*2.399+phase
            radius = .218*sqrt(i)
            b = r(.22,.41)*(1.31-radius*.55)
            s.rock((radius*cos(a),0,radius*sin(a)*.83),(b,b*factor*r(1.11,1.97),b*.84),
                   'granite' if i%3 else 'basalt','strataRock',5,'chip',(.08,.03))
    else:
        for i in range(6+grade):
            t = phase+i*2.399
            a = .31*sqrt(i)
            b = r(.33,.58) if i else .91
            height = factor*(r(.47,1.41) if i else 2.04)
            s.rock((a*cos(t),0,a*sin(t)),(b,height,b*.9),'granite',
                   'strataRock',7,'crag',(.12,-.04),'basalt')
    for i in range(9):
        t = 2.399*i+phase
        b = r(.105,.24)*factor
        s.rock((1.18*cos(t)*factor,0,1.12*sin(t)*factor),(b,b*1.13,b*.87),
               'sandstone' if k=='reef' else 'basalt','granite',5,'flake')


def race(s, path, width, offset=0):
    """Curved sheet, with two exposed stream edges and ridged surface."""
    rings = []
    path = [Vector((offset,y,z)) for y,z in path]
    for i,p in enumerate(path):
        tangent = (path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        normal = tangent.cross(c.RIGHT)
        half = width*.5*(1+.091*sin(i+s.key))
        section = [(-1,-.09),(1,-.09)]
        for j in range(9):
            section.append((1-j*.25,.027*sin(j*5+i+s.key)+.026*(j%2)))
        rings.append([p+c.RIGHT*u*half+normal*v for u,v in section])
    s.loft(rings,['water']*(len(rings)-1))


def pool(s, xyz, a, b, depth, vortex=False):
    x,y,z = xyz
    rings = []
    n = 22
    levels = [(0,.85),(.72,1),(1,.96)]
    if vortex:
        levels += [(.91,.75),(.78,.46),(.46,.22),(.12,.08)]
    for j,(f,r) in enumerate(levels):
        row = []
        for i in range(n):
            t = tau*i/n
            rad = r*(1+.058*sin(5*t+s.key)+.043*cos(3*t))
            row.append((x+a*cos(t)*rad,y+depth*f+.012*sin(4*t+j)*f,z-b*sin(t)*rad))
        rings.append(row)
    s.loft(rings,['stone']+['water']*(len(levels)-2),'water')


def water(s):
    r = s.rng.uniform
    h,k = s.h,s.kind
    if k in ('spring','whirl'):
        swirl = k=='whirl'
        height = h*(.29 if swirl else .19)
        pool(s,(0,0,0),1.34,1.25,height,swirl)
        for j in range(11):
            t = tau*j/11
            a = r(.22,.38)
            s.rock((1.23*cos(t),0,1.13*sin(t)),(a,height*r(.84,1.64),a*.9),
                   'stone','moss' if j%3 else 'stone',6,'chip')
        if swirl:
            for j in range(3):
                path = []
                for i in range(16):
                    u = i/15
                    t = j*tau/3+u*4.82
                    radius = 1.15-u
                    y = height*between(.985,.4,u**2)
                    path.append((radius*cos(t),y,.92*radius*sin(t)))
                s.vein(path,[.012+.051*sin(pi*i/15) for i in range(16)],'water')
        else:
            s.rock((0,0,-.2),(.49,height*1.49,.47),'stone','moss',8,'crag')
            for i in range(5):
                a = i*2.4
                path = []
                for j in range(8):
                    u = j/7
                    y = between(height*1.42,height*.9,u)+h*(.31+.08*sin(i))*4*u*(1-u)
                    path.append((u*.71*cos(a),y,-.18+u*.64*sin(a)))
                s.vein(path,[.081-j*.006 for j in range(8)],'water',5)
        return
    if k=='millRace':
        race(s,[(h*.82,-1.54),(h*.81,-.77),(h*.79,-.27),(h*.55,.31),
                (h*.19,.97),(.14,1.26),(.11,1.54)],1.13)
        for j,level in enumerate((.78,.76,.46,.14,.05)):
            s.block((0,0,-1.21+.6*j),(1.47,h*level,.65),'stone')
        for sign in (-1,1):
            x = .83*sign
            for i,f in enumerate((.95,.92,.86,.55,.29)):
                s.block((x,0,-1.21+.6*i),(.62,h*f,.67),'stone','moss' if i%2 else 'stone',.032)
            s.block((x,0,-.59),(.43,h,.57),'stone','stone')
        s.block((0,h*.89,-.59),(2.19,.19,.26),'stone','moss')
        for i in range(7):
            s.vein([(-.562+i*.18,h*.76,-.6),(-.562+i*.18,h*.94,-.6)],.039,'stone',5)
        return

    slender = k=='thinFall'
    hot = k=='onsenFall'
    pool(s,(0,0,.51),1.31,.94,.18)
    if hot:
        # Terraced sinter lips, with projecting shallow bowls.
        for i in range(3):
            y = h*(.68-.24*i)
            z = -.83+i*.61
            s.rock((0,0,z),(.98,y,.62),'stone','moss',7,'chip')
            pool(s,(0,y-.12,z),.93,.61,.15)
            race(s,[(y+.03,z),(y+.06,z+.43),(y-.04,z+.61),
                    (max(.14,h*(.44-.24*i)+.08),z+.77)],.92-i*.11)
    else:
        for i in range(5):
            x = (i-2)*.52
            y = h*(r(.83,1) if abs(x)>.71 else .85)
            s.rock((x,0,-1),(.47,y,.42),'stone','moss',6,'crag',(.09,-.06))
        if slender:
            race(s,[(h*.95,-1.27),(h*.94,-.6),(h*.91,-.37),(h*.85,-.22),
                    (h*.64,-.04),(h*.4,.067),(.19,.18),(.14,.41)],.32)
        else:
            s.rock((0,0,-.31),(1.15,h*.52,.57),'stone','moss',8,'chip')
            path = [(h*.95,-1.24),(h*.93,-.55),(h*.84,-.34),(h*.56,-.26),
                    (h*.54,.08),(h*.48,.3),(.21,.5),(.13,.72)]
            race(s,path,.89,-.28)
            race(s,[(y*.97,z+.072) for y,z in path],.51,.49)
    for sign in (-1,1):
        for i in range(3):
            x = sign*(.98+r(-.07,.09))
            s.rock((x,0,-.64+i*.63),(.46,h*r(.49,.83)/(i+.82),.45),
                   'stone','moss',6,'chip')
    for i in range(8):
        t = i*2.4
        z = .48+(.58 if hot else 0)
        s.rock((.42*cos(t),.12,z+.22*sin(t)),(.19,r(.08,.27),.16),'water',n=5,shape='flake')


def arch(s, spring, a, b, depth, ice=False, broken=False):
    """Independent radial blocks with a battered intrados and broken outer course."""
    r = s.rng.uniform
    count = 13 if ice else 11
    for j in range(count):
        if broken and j in (3,4,5):
            continue
        f = r(.33,.56) if ice else (.47 if j!=5 else .59)
        rings = []
        for t in (pi*(j-.021)/count,pi*(j+1.021)/count):
            row = []
            for lift,z in [(-.18,-.83),(-.18,.81),(-.08,1),(.79,1),
                           (1,.77),(1,-.77),(.74,-1),(.02,-1)]:
                rad = lift*f+r(-.067,.058)*(1 if ice else .39)
                row.append(((a+rad)*cos(t), spring+(b+rad)*sin(t),z*depth*r(.9,1)))
            rings.append(row)
        mat = ('glacier' if j%3 else 'iceCrack') if ice else (
            'pilgrimSlab' if j%2 else 'weatheredStone')
        s.loft(rings,[mat])
        if ice and j in (2,4,5,8,9,10):
            t = pi*(j+.51)/count
            y = spring+(b-.04)*sin(t)
            length = r(.21,.62)
            s.rock(((a-.03)*cos(t),y-length,.24),(.093,length+.11,.092),
                   'iceCrack','glacier',5,'fang',(.046,.014))


def ice(s):
    k = s.kind
    r = s.rng.uniform
    big = s.size=='m'
    if k=='iceArch':
        a = 1.24 if big else .92
        for sign in (-1,1):
            x = a*sign
            s.rock((x,0,0),(.57,.79,.68),'glacier','driftSnow',8,'crag',seam='iceCrack')
            for j in range(3):
                s.rock((x+r(-.32,.35),0,r(.43,.64)),(.23,r(.33,.79),.23),
                       'iceCrack','driftSnow',5,'tooth',(.13*sign,.03))
        arch(s,.54,a,.68 if big else .51,.51,ice=True)
        s.rock((0,1.19 if big else 1.02,0),(.86,.39,.58),'glacier','driftSnow',9,'bank')
    elif k=='drift':
        for i in range(8):
            x = -.98+1.91*i/7
            z = .45*cos(i*1.81+s.key)
            h = r(.51,1.13)*(1.33 if big else .78)
            s.rock((x,0,z),(.88,h,.69),'glacier' if i%2 else 'iceCrack',
                   'driftSnow',9,'bank',(.24,.06),'driftSnow')
        for i in range(8):
            x = r(-1.49,1.49)
            s.rock((x,0,r(.58,.9)),(.43,.29,.21),'driftSnow','driftSnow',6,'chip')
    elif k=='crackEdge':
        # Twin rows of broken ice plates face away from a zigzag fissure.
        for side in (-1,1):
            for i in range(6):
                x = (i-2.5)*.59
                z = .135*cos(3*i)+side*.52
                h = r(.51,1.37)*(1 if big else .69)
                s.block((x,0,z),(.72,h,.95),'glacier','driftSnow',.19,
                        yaw=side*r(-.24,.24),lean=r(-.1,.1))
                s.rock((x,0,z-side*.42),(.19,h*1.29,.23),'iceCrack','glacier',
                       5,'tooth',(.18,side*.29))
        s.block((0,0,0),(3.52,.29,.74),'glacier','iceCrack',.11)
    else:
        for i in range(5):
            x = (i-2)*.75
            h = (1.29 if big else .94)+.12*sin(2*i+s.key)
            s.rock((x,0,-.31),(.63,h,.52),'glacier','iceCrack',6,'crag',(.07,.13))
            s.rock((x,h*.71,.16),(.76,.53,.77),'iceCrack','driftSnow',6,'bank')
            for j in range(3):
                length = r(.26,.77)
                s.rock((x+(j-1)*.224,h*.84-length,.68),
                       (.112,length+.19,.143),'glacier','iceCrack',5,'fang',
                       (.037,r(-.086,.03)))


def ruins(s):
    k = s.kind
    r = s.rng.uniform
    big = s.size=='m'
    stone,slab = 'weatheredStone','pilgrimSlab'
    if k=='brokenWall':
        heights = (4,5,4,3,2,2) if big else (1,2,2,4,3,2)
        for j in range(max(heights)):
            for i,h in enumerate(heights):
                if j>=h:
                    continue
                x = (i-2.5)*.63+.17*(j%2)
                s.block((x,j*.442,r(-.068,.068)),(.72,.48,.78),
                        stone if (i+j)%4 else slab,'moss' if h==j+1 and i%3 else stone,
                        r(-.29,.28) if j==h-1 else .015,yaw=r(-.09,.085))
        for i in range(2):
            s.block(((-1.42,1.21)[i],0,.31),(.41,1.18 if i else .75,.59),slab,stone,.17)
    elif k=='gateRow':
        for sign in (-1,1):
            x = 1.31*sign
            s.block((x,0,0),(.93,.34,1.19),slab)
            s.block((x,.3,0),(.63,1.11,.78),stone,slab,.048,lean=-.05*sign)
            s.block((x,1.34,0),(.86,.27,.97),slab,'moss',.042)
            for j in (-1,1):
                s.block((x+j*.21,.33,.36),(.105,1,.112),slab,stone,.064)
        arch(s,1.51,1.18,1.08,.44,broken=not big)
        for i in range(4):
            a = (i+6.5)*pi/11
            s.rock((1.41*cos(a),1.51+1.29*sin(a),.28),(.22,.26,.24),stone,'moss',5)
    elif k=='fallenColumn':
        # Half-standing shaft with a slanted, fluted fracture, two displaced drums.
        x = -1.36
        s.block((x,0,0),(1.26,.29,1.25),stone,slab)
        rings = []
        for y,radius in ((.23,.59),(.38,.61),(.44,.48),(.49,.54),(.58,.48),
                         (.62,.41),(1.19 if not big else 2.32,.377)):
            row = []
            for j in range(24):
                t = tau*j/24
                f = radius*(1 if y<.6 or j%2 else .86)
                dy = .25*cos(t)+r(-.14,.14) if y>1 else 0
                row.append((x+f*cos(t),y+dy,-f*sin(t)))
            rings.append(row)
        s.loft(rings,[stone,slab,stone,slab,stone,slab],stone)
        for i in range(2):
            rings = []
            for dx,f in ((0,.38),(.13,.42),(1,.412),(1.19,.34)):
                row = []
                for j in range(18):
                    t = tau*j/18
                    rad = f*(.91 if j%2 else 1)
                    chip = r(-.11,.09) if dx==0 or dx>1 else 0
                    row.append((-.78+1.22*i+dx+chip,.42*cos(pi/9)+rad*cos(t),
                                .06+.14*i+rad*sin(t)-.18*dx))
                rings.append(row)
            s.loft(rings,[stone,slab,'moss' if i else stone],stone)
        for i in range(4):
            s.rock((x+r(-.31,.32),.24,.39),(.19,.21,.18),'moss',n=5)
    elif k=='altarBlock':
        s.block((0,0,0),(3.4,.31,1.41),stone,'moss')
        s.block((0,.27,0),(2.74,.22,1.23),slab)
        s.block((0,.45,0),(2.53,.91,1.09),stone,slab,.066)
        for i in range(2):
            s.block((-.74+1.54*i,1.26,.02),(1.54,.29,1.38),slab,'moss' if i else slab,
                    cut=.16 if i else -.03,yaw=.074*i)
        for i in (-1,1):
            x = 1.1*i
            s.block((x,1.45,-.29),(.47,1.32 if big and i<0 else .58,.52),stone,slab,.21)
            s.block((x,.41,.51),(.29,.89,.21),slab,'moss',.07)
        # Interlocked lozenges, worked on both faces.
        for sign in (-1,1):
            for x in (-.58,0,.58):
                path = [(x+u,.87+y,.54*sign) for u,y in
                        ((0,.32),(-.32,0),(0,-.32),(.32,0),(0,.32))]
                s.vein(path,.057,slab)
    elif k=='stairRuin':
        for j in range(5 if big else 4):
            for i in range(3):
                if (i,j) in ((2,0),(0,3)):
                    continue
                x = 1.04*(i-1)+r(-.04,.04)
                s.block((x,0,.54-j*.29),(1.13,.23*(j+1),.43),stone,
                        'moss' if (i+j)%4==1 else slab,.024,yaw=r(-.08,.08))
        for sign in (-1,1):
            x = sign*1.69
            y = .92 if sign>0 else (2.24 if big else 1.31)
            s.block((x,0,-.43),(.67,y,.74),stone,slab,.13)
            s.block((x,0,.16),(.68,.61,.64),slab,'moss',.096)
    for i in range(10):
        x = r(-1.73,1.73)
        z = r(.42,.69)*(-1 if i%3 else 1)
        b = r(.091,.24)
        s.rock((x,0,z),(b,b*r(.87,1.62),b*.89),stone,'moss' if i%3 else slab,5,'flake')


BUILDERS = {
    'cliffFace': (cliff, 'nature.cliff.1', 18),
    'slopeSkirt': (skirt, 'nature.scree', 18),
    'shoreline': (skirt, 'nature.bankRoots', 12),
    'rockSet': (rock_group, 'nature.rock.m', 18),
    'waterFeature': (water, 'nature.mossFalls', 12),
    'snowIce': (ice, 'nature.iceShard', 8),
    'ruinPiece': (ruins, 'nature.roadRuin', 10),
}


def check_shell(s):
    # A closed boundary has exactly one paired opposite half-edge. Verify
    # before the exporter splits points at UV, normal and material seams.
    edges = set()
    for tri in s.faces:
        for a,b in zip(tri,tri[1:]+tri[:1]):
            assert (a,b) not in edges, (s.spec['id'],a,b)
            edges.add((a,b))
    assert all((b,a) in edges for a,b in edges), s.spec['id']
    # Join touching fragments in memory, retaining separate baked normals.
    # Each cluster must have a route to the ground, waterline or buried toe.
    parents = list(range(len(s.points)))

    def root(i):
        while parents[i]!=i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    for a,b in edges:
        parents[root(a)] = root(b)
    bvh = BVHTree.FromPolygons(s.points,s.faces,all_triangles=True)
    for a,b in bvh.overlap(bvh):
        parents[root(s.faces[a][0])] = root(s.faces[b][0])
    floor = -s.h if s.spec['family'] in EDGES else 0
    supported = {root(i) for i,p in enumerate(s.points) if p.y<=floor+.0001}
    assert all(root(i) in supported for i in range(len(s.points))), s.spec['id']
    if s.spec['family'] in EDGES:
        lo = [-s.w/2,-s.h-BURIED,0]
        hi = [s.w/2,0,s.d]
        for p in s.points:
            assert all(lo[i]-.00001<=v<=hi[i]+.00001 for i,v in enumerate(p)), (s.spec['id'],p)


def emit(spec, seed, far):
    family = spec['family']
    name = spec['id']
    c.reset(seed)
    s = Sculpt(spec,seed,far)
    BUILDERS[family][0](s)
    check_shell(s)
    s.build()
    path = OUT/spec['lod1' if far else 'file']
    result = c.export_glb(path,ground=family not in EDGES,name=name,
                          max_triangles=5000 if spec['lod1'] and not far else 1500,
                          max_bytes=1_500_000)
    assert result['triangles']==len(s.faces), (name,len(s.faces),result['triangles'])
    data = path.read_bytes()
    assert len(data)==result['bytes']
    doc = json.loads(data[20:20+int.from_bytes(data[12:16],'little')])
    assert [m['name'] for m in doc['materials']]==result['materials']
    assert doc['asset']['version']=='2.0' and data[:4]==b'glTF'
    prims = doc['meshes'][0]['primitives']
    assert sum(doc['accessors'][p['indices']]['count'] for p in prims)==3*len(s.faces)
    positions = [doc['accessors'][p['attributes']['POSITION']] for p in prims]
    bounds = [[round(fn(a[key][i] for a in positions),5) for i in range(3)]
              for fn,key in ((min,'min'),(max,'max'))]
    lo,hi = bounds
    dims = [round(b-a,5) for a,b in zip(lo,hi)]
    if family in EDGES:
        assert bounds==[[-s.w/2,-s.h-BURIED,0],[s.w/2,0,s.d]], (name,bounds)
    else:
        assert lo[1]==0 and all(abs(lo[j]+hi[j])<.00002 for j in (0,2)), (name,bounds)
    print(path.name, len(s.faces), len(data), dims, flush=True)
    return len(s.faces),dict(file='v4_landform/'+path.name,sha256=hashlib.sha256(data).hexdigest(),
                             bytes=len(data),bounds=bounds,dimensions=dims,materials=result['materials'])


def main():
    specs = [a for a in json.loads(SPEC.read_bytes())['assets']
             if a['kit']=='nature' and a['family'] in BUILDERS]
    assert len(specs)==96 and sum(bool(a['lod1']) for a in specs)==18
    assets = {}
    for family,(_,fallback,count) in BUILDERS.items():
        group = [a for a in specs if a['family']==family]
        assert len(group)==count
        for spec in group:
            name = spec['id']
            anchor = 'top-front-edge' if family in EDGES else 'ground-center'
            seed = int(hashlib.sha256(name.encode()).hexdigest()[:8],16)
            triangles,row = emit(spec,seed,False)
            mount = dict(drop=spec['dims'][1],buried=BURIED) if family in EDGES else {}
            row.update(part=None, family=family, tier=2, variant=spec['variant'], size=spec['size'],
                       anchor=anchor, nominalDimensions=spec['dims'], triangles={'lod0':triangles},
                       walk=spec['walk'], collider=spec['collider'], mount=mount, pivots=[], lights=[],
                       seed=seed, fallback=fallback, usedBy=[])
            if spec['lod1']:
                low,row['lod1'] = emit(spec,seed,True)
                assert triangles>1500 and 5*low<=2*triangles, (name,triangles,low)
                assert row['bounds']==row['lod1']['bounds']
                assert row['materials']==row['lod1']['materials']
                row['triangles']['lod1'] = low
            assets[name] = row
    files = [f for row in assets.values() for f in (row,row.get('lod1')) if f]
    assert len({f['sha256'] for f in files})==114
    assert set(OUT.glob('*.glb'))=={OUT.parent/f['file'] for f in files}
    for f in files:
        assert hashlib.sha256((OUT.parent/f['file']).read_bytes()).hexdigest()==f['sha256']
    MANIFEST.parent.mkdir(exist_ok=True)
    manifest = dict(version=1,kit='nature',up='+Y',front='+Z',unit='m',assets=assets)
    MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    assert json.loads(MANIFEST.read_bytes())==manifest
    print('A3L',bpy.app.version_string,'verified',len(assets),'assets,',len(files),'GLB,',
          sum(f['bytes'] for f in files),'bytes, peak',max(f['bytes'] for f in files),flush=True)


if __name__=='__main__':
    main()
