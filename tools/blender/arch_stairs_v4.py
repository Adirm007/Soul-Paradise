"""Outdoor stair kit. Run with Blender 4.5 LTS --background --python tools/blender/arch_stairs_v4.py.

Cross-sections are ordered left to right looking uphill in Three coordinates.
The entry datum is the foot of the first riser. Distances on winders are
measured on the walking line, never on the inner edge or the outside rail.
"""
import hashlib
import json
import math
from pathlib import Path
import re
import struct
import sys
from collections import Counter, defaultdict
from math import ceil, cos, pi, sin

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = ROOT / 'docs/v4-map-overhaul/design-spec/data/assets.v4.json'
OUTPUT = ROOT / 'web/world/scene-assets/models/arch/v4_stairs'
MANIFEST = HERE / 'v4_manifests/arch_stairs.json'
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
import common as c
from mathutils import Vector

# paving, riser, cheek, coping, baluster, handrail, metalwork
PALETTES = {
    'stone': ('stone','mortar','retainAshlar','copingStone','stone','darkWood','bronze'),
    'brick': ('brick','terracotta','brick','sandstone','castIron','wood','copper'),
    'timber': ('boardwalk','wood','timberFrame','cedarWood','darkWood','wood','iron'),
    'iron': ('rivetSteel','castIron','basalt','iron','iron','copperPipe','brass'),
    'granite': ('granite','stone','granite','marble','slate','copingStone','gold'),
    'court': ('marble','brick','retainAshlar','copingStone','castIron','bronze','gold'),
    'arc': ('stone','sandstone','weatheredStone','copingStone','iron','cedarWood','moss'),
    'cliff': ('weatheredStone','stone','strataRock','granite','wood','darkWood','iron'),
    'pier': ('stone','granite','retainAshlar','copingStone','iron','wood','brass'),
}
STYLES = dict(half='court',third='court',quarter='court',left='pier',right='pier',
              splitTwin='court',rampStone='stone',stepCliff='cliff',timberCliff='timber',
              stonePier='pier',treeTrunk='timber',ironCore='iron')


def point(x, z):
    return Vector((x, 0, z))


def high(p, y):
    return Vector((p.x, y, p.z))


def clean(p):
    return [round(v, 6) for v in p]


def middle(pair):
    return pair[0].lerp(pair[1], .5)


def blend(a, b, f):
    return tuple(p.lerp(q, f) for p,q in zip(a,b))


def frame(p, right, width):
    side = right * (.5*width)
    return (p-side, p+side)


class Stair:
    def __init__(self, spec, far):
        self.v = spec['variant']
        self.size = spec['size']
        self.height = spec['dims'][1]
        self.style = STYLES.get(self.v, 'arc' if spec['family']=='stairArc' else self.v)
        (self.pave, self.rise, self.wall, self.cap,
         self.bar, self.rail, self.trim) = PALETTES[self.style]
        self.far = far
        self.rich = bool(spec['lod1']) and not far
        self.compact = spec['family']=='stairSwitchback' and not self.rich
        self.batches = defaultdict(lambda: ([], []))
        self.anchors, self.landings, self.exits = [], [], []
        self.meta = {}
        self.spiral = spec['family']=='stairSpiralOpen'
        self.tread = .30

    def measure(self, n, width):
        self.n, self.width, self.riser = n, width, self.height/n
        assert .15-1e-9 <= self.riser <= .18+1e-9

    def face(self, mat, vertices):
        pts, faces = self.batches[mat]
        faces.append(tuple(range(len(pts), len(pts)+len(vertices))))
        pts.extend(vertices)

    def finish(self):
        for mat, (pts, faces) in sorted(self.batches.items()):
            c.mesh('Stair.'+mat, pts, faces, mat)
        assert len(self.anchors)==self.n and self.exits
        for i,(x,y,z) in enumerate(self.anchors,1):
            assert abs(y-i*self.riser) < 2e-6
        assert self.anchors[0][::2]==[0,0]
        steps = dict(n=self.n, riser=self.riser, tread=self.tread,
                     width=round(self.width,6), landings=self.landings)
        return steps, dict(anchors=self.anchors, exit=self.exits[0], exits=self.exits,
                           **self.meta)

    def band(self, sections, low, top, mat):
        """Closed joinery, with a shared section at each mitre or change of grade."""
        prev = None
        for (a,b),h in sections:
            row = [high(a,low(h)),high(b,low(h)),high(b,top(h)),high(a,top(h))]
            if prev is None:
                self.face(mat, row)
            else:
                for i in range(4):
                    j = (i+1)%4
                    self.face(mat, (prev[i],row[i],row[j],prev[j]))
            prev = row
        self.face(mat, prev[::-1])

    def post(self, p, right, low, top, w, mat, w2=None):
        fwd = c.UP.cross(right)
        def corners(h, d):
            return [high(p+(right*x+fwd*z)*(d*.5),h)
                    for x,z in ((-1,-1),(1,-1),(1,1),(-1,1))]
        a, b = corners(low,w), corners(top,w if w2 is None else w2)
        self.face(mat,a[::-1])
        self.face(mat,b)
        for i in range(4):
            j = (i+1)%4
            self.face(mat,(a[i],a[j],b[j],b[i]))

    def panel(self, a, b, h, level, pitch, number, divisions=1, bases=(0,0),
              edges=(True,True)):
        """Fold one surface over the mass of the stair. End walls and soffit
        follow the same polygon as the tread. Each fan sector shares radial
        joints with its neighbours. No paper-thin back on the high side.
        """
        low = h-pitch
        rows = []
        def row(section, y, mat):
            rows.append(((high(section[0],y),high(section[1],y)),mat))
        row(a,bases[0],self.wall)
        if level:
            row(a,h,self.wall)
        elif self.far:
            row(a,h,self.rise)
        else:
            # Recessed riser and two-depth worn lip. Keep the top leading
            # edge exactly on station, even along an inside winder.
            if low > bases[0]+.0001:
                row(a,low,self.wall)
            if self.compact:
                row(a,h-.046,self.rise)
            else:
                row(a,h-.058,self.rise)
                row(blend(a,b,-.038 if number else 0),h-.034,self.trim if self.style=='iron' else self.rise)
            row(a,h,'stairNosing')
            if not self.compact:
                row(blend(a,b,.17+.025*sin(8.3*number)),h,'stairNosing')
        row(b,h,self.pave)
        row(b,bases[1],self.wall)
        for j, (end,mat) in enumerate(rows):
            start = rows[j-1][0]
            courses = divisions if self.rich and mat in (self.pave,self.rise) else 1
            for k in range(courses):
                m = mat
                if courses>1 and (number+k)%4==0:
                    m = 'stone' if mat==self.pave else self.cap
                def slab(pair, f):
                    return pair[0].lerp(pair[1], f)
                l,r = k/courses,(k+1)/courses
                self.face(m, (slab(start,l), slab(start,r), slab(end,r), slab(end,l)))
        for i in (0,1):
            if not edges[i]:
                continue
            contour = [pair[i] for pair,_ in rows]
            self.face(self.wall, contour[::-1] if i else contour)

    def newel(self,p,right,h,terminal):
        size = .226 if terminal else .158
        start = h+.115
        if self.far or self.compact:
            self.post(p,right,start,h+1.075,size,self.bar)
        elif not self.rich:
            self.post(p,right,start,h+1.01,size*.78,self.bar)
            if terminal:
                if self.style=='granite':
                    self.post(p,right,h+1.01,h+1.075,size,self.cap,.062)
                elif self.style=='iron':
                    self.post(p,right,h+1.01,h+1.075,size*.83,self.trim,size*.54)
                    self.post(p,right,h+.73,h+.795,size*.86,self.rail)
                else:
                    self.post(p,right,h+1.01,h+1.075,size,self.cap)
                    self.post(p,right,h+.32,h+.42,size,self.trim,size*.79)
        else:
            self.post(p,right,start,h+.37,size,self.wall,size*.84)
            self.post(p,right,h+.37,h+.425,size,self.cap)
            self.post(p,right,h+.425,h+.89,size*.68,self.bar,size*.56)
            self.post(p,right,h+.89,h+.94,size*.78,self.rail,size)
            self.post(p,right,h+.94,h+1.015,size,self.cap)
            self.post(p,right,h+1.015,h+1.075,size,self.trim,size*.55)

    def fence(self, line, suspended=False, shared_ends=False):
        """Line contains (centre, local right, walking elevation) samples."""
        def sweep(width, lo, hi, mat):
            path = [(frame(p,r,width),h) for p,r,h in line]
            self.band(path,lo,hi,mat)
        sweep(.194,lambda h:max(0,h-.30) if suspended else 0,
              lambda h:h+.235,self.wall)
        sweep(.106,lambda h:h+.91,lambda h:h+1.005,self.rail)
        if not self.compact:
            sweep(.212,lambda h:h+.225,lambda h:h+.286,self.cap)
        if self.rich:
            sweep(.084,lambda h:h+.40,lambda h:h+.45,self.bar)
            sweep(.118,lambda h:h+.984,lambda h:h+1.016,self.trim if self.style!='arc' else self.cap)
            sweep(.202,lambda h:h+.151,lambda h:h+.185,self.trim)
        distance = [0]
        for a,b in zip(line,line[1:]):
            distance.append(distance[-1]+(a[0]-b[0]).length)
        length = distance[-1]
        count = ceil(length/(1.65 if self.compact else 1.32))
        if self.v=='rampStone':
            count = ceil(length/1.55)
        # Set posts by physical distance, not by polygon count.
        def at(d):
            for j in range(1,len(line)):
                if distance[j]>=d-1e-6:
                    p,r,h = line[j-1]
                    q,s,g = line[j]
                    f = (d-distance[j-1])/(distance[j]-distance[j-1])
                    return p.lerp(q,f),r.lerp(s,f).normalized(),h+(g-h)*f
            raise ValueError('Missing railing station')
        for i in range(count+1):
            terminal = i in (0,count)
            if not (terminal and shared_ends):
                self.newel(*at(length*i/count),terminal)
            if i==count or self.far:
                continue
            if self.compact:
                if length/count>1.04:
                    p,r,h = at(length*(i+.5)/count)
                    self.post(p,r,h+.21,h+.94,.058,self.trim)
                continue
            bars = 3 if self.rich else 1
            for k in range(1,bars+1):
                p,r,h = at(length*(i+k/(bars+1))/count)
                if self.rich and self.style in ('court','pier','arc'):
                    self.post(p,r,h+.28,h+.51,.077,self.bar,.041)
                    self.post(p,r,h+.51,h+.58,.082,self.rail,.073)
                    self.post(p,r,h+.58,h+.92,.048,self.bar,.065)
                else:
                    self.post(p,r,h+.28,h+.92,.054,self.bar)
                    if self.rich:
                        self.post(p,r,h+.68,h+.748,.078,self.trim)
        if not self.rich and not self.far and not self.compact:
            sweep(.064,lambda h:h+.48,lambda h:h+.536,self.bar)

    def edges(self, pairs, heights, both=True):
        for side in ((-1,1) if both else (-1,)):
            line = []
            for (a,b),h in zip(pairs,heights):
                right = (b-a).normalized()
                p = (b if side>0 else a) + right*(side*.092)
                line.append((p,right,h))
            self.fence(line, self.spiral)


    def landing(self, p, width, depth):
        assert depth >= 1.2-1e-6
        self.landings.append(dict(at=clean(p),size=[round(width,6),round(depth,6)]))

    def flight(self, x, z, direction, start, count, branch=False):
        assert count <= 16
        right = point(direction,0)
        pairs, heights = [], []
        for j in range(count+1):
            p = point(x,z-direction*self.tread*j)
            pair = frame(p,right,self.width)
            h = (start+j)*self.riser
            if j:
                self.panel(pairs[-1],pair,h,False,self.riser,start+j-1,5)
                if not branch:
                    self.anchors.append(clean(high(middle(pairs[-1]),h)))
            pairs.append(pair)
            heights.append(h)
        self.edges((pairs[0],pairs[-1]),(heights[0],heights[-1]))
        if start+count==self.n:
            self.exits.append(clean(high(p,self.height)))
        # Flush joints on straight stonework, diagonal plank bracing on timber.
        if self.v in ('stone','granite','brick'):
            for j in range(count):
                a = middle(pairs[j])
                for u in (-.56,.15,.83) if j%2 else (-.84,-.12,.58):
                    center = a+right*u
                    w = frame(center+point(0,.0015),right,.012)
                    w2 = frame(center+point(0,-.047),right,.012)
                    self.face('mortar',[high(p,heights[j]+dy)
                                         for p,dy in ((w[0],.012),(w[1],.012),
                                                      (w[1],self.riser-.06),(w[0],self.riser-.06))])
                    # Set joints into the tread, stopping at the bevel.
                    corners = [*w2, *(p+point(0,-.25) for p in reversed(w2))]
                    self.face('mortar',[high(p,heights[j+1]+.001) for p in corners])
        if self.style=='timber' and (not self.compact or self.far):
            for sign in (-1,1):
                edge_x = x+sign*(self.width/2+.212)
                for j in range(0,count,4):
                    a = point(edge_x,z-direction*(j+.12)*self.tread)
                    b = point(edge_x,z-direction*(min(j+4,count)-.12)*self.tread)
                    lo,hi = heights[j],heights[min(j+4,count)]
                    self.band([(frame(a,right,.064),lo),(frame(b,right,.064),hi)],
                              lambda h:h*.28,lambda h:h*.28+.105,self.rail)
                    self.post(a,right,0,lo+.125,.11,self.wall)
        elif self.style=='timber':
            # The closed wooden stringers sit in continuous stone footings.
            for sign in (-1,1):
                base = point(x+sign*(self.width/2+.1),z)
                end = point(base.x,p.z)
                self.band([(frame(v,right,.222),0) for v in (base,end)],
                          lambda _:0,lambda _:.146,'stone')
        elif not self.compact or self.far:
            # Projecting piers tie the high wall into the grade. The cap,
            # shaft and toe simplify to a single batter in the distance.
            for sign in (-1,1):
                edge = x+sign*(self.width/2+.167)
                for j in range(count-1,1,-5):
                    pos = point(edge,z-direction*j*self.tread)
                    top = heights[j]-.06
                    if self.rich:
                        self.post(pos,right,0,.18,.31,'stone',.253)
                        self.post(pos,right,.18,top,.223,self.wall,.19)
                        self.post(pos,right,top,top+.096,.28,self.cap)
                    else:
                        self.post(pos,right,0,top,.31,self.wall,.204)
                        if not self.far:
                            self.post(pos,right,top,top+.096,.28,self.cap)
        return p.z

    def straight(self):
        self.measure(int(self.size[1:]),2.4)
        self.flight(0,0,1,0,self.n)

    def return_pad(self, xs, z, direction, steps, depth):
        h = steps*self.riser
        left = min(xs)-self.width*.5-.191
        right = max(xs)+self.width*.5+.191
        p = point((left+right)/2,z-direction*depth*.5)
        w = right-left
        self.landing(high(p,h),w,depth)
        ends = sorted((z,z-direction*depth),reverse=True)
        front, rear = [(point(left,v),point(right,v)) for v in ends]
        self.panel(front,rear,h,True,0,steps,ceil(w/.53))
        # Leave the entire side facing the runs open for the turn.
        outer = z-direction*depth
        for x in (left+.098,right-.098):
            self.fence([(point(x,v),point(1,0),h) for v in ends],shared_ends=True)
        self.fence([(point(x,outer),point(0,1),h) for x in (left+.098,right-.098)])
        if self.rich:
            # Inlaid border lines and a compass rosette in the turning bay.
            for offset in (.23,.31):
                a,b = point(left+.22,outer+direction*offset),point(right-.22,outer+direction*offset)
                self.band([(frame(t,point(0,1),.03),h) for t in (a,b)],
                          lambda y:y-.01,lambda y:y+.003,self.rail)
            self.medallion(p,h,.355)

    def medallion(self, p, h, radius):
        def pt(k,r,y):
            return high(p+point(cos(k*pi/8),-sin(k*pi/8))*r,h+y)
        for i in range(16):
            self.face(self.rail,[pt(i,radius,.003),pt(i+1,radius,.003),
                                 pt(i+1,radius*.88,.003),pt(i,radius*.88,.003)])
            self.face(self.trim if i%2 else self.cap,
                      [high(p,h+.005),pt(i,radius*(.8 if i%2 else .37),.005),
                       pt(i+1,radius*(.37 if i%2 else .8),.005)])

    def dogleg(self):
        count = {'h24':7,'h36':11,'h48':15}[self.size]
        self.measure(2*count,2.0 if self.v!='splitTwin' else 1.84)
        pitch = self.width+.48
        xs = {'left':[-pitch],'right':[pitch],'splitTwin':[pitch,-pitch]}[self.v]
        z = self.flight(0,0,1,0,count)
        self.return_pad([0]+xs,z,1,count,1.64)
        for k,x in enumerate(xs):
            self.flight(x,z,-1,count,count,branch=bool(k))
        if len(xs)>1:
            self.meta['branchAnchors'] = [[-x,y,z] for x,y,z in self.anchors[count:]]

    def switchback(self):
        count = 6 if self.size=='seg3' else 9
        self.measure(3*count,{'rampStone':2.18,'timberCliff':1.6,'stepCliff':1.86}[self.v])
        direction = -1 if self.v=='stepCliff' else 1
        pitch = direction*(self.width+.48)
        depth = {'rampStone':1.58,'timberCliff':1.32,'stepCliff':1.44}[self.v]
        z = 0
        for i,sign in enumerate((1,-1,1)):
            z = self.flight(i*pitch,z,sign,i*count,count)
            if i<2:
                self.return_pad([i*pitch,(i+1)*pitch],z,sign,(i+1)*count,depth)
        # Stone haulers' variant carries two continuous side skids.
        if self.v=='rampStone' and not self.far:
            for i,sign in enumerate((1,-1,1)):
                for side in (-1,1):
                    line = []
                    for j in (0,count):
                        p = point(i*pitch+side*(self.width/2-.063),
                                  -(j if sign>0 else count-j)*self.tread)
                        line.append((frame(p,point(sign,0),.122),(i*count+j)*self.riser))
                    self.band(line,lambda h:h+.032,lambda h:h+.17,'copingStone')

    def radial(self, radius, rests):
        """Wind clockwise. Long arcs absorb unused length in level belvederes.
        The spiral instead uses a sealed helical soffit socketed into its core.
        """
        def station(distance):
            angle = distance/radius
            right = point(cos(angle),sin(angle))
            return frame(point(radius,0)-right*radius,right,self.width)
        distance = 0
        heights, pairs = [0], [station(0)]
        for i in range(self.n):
            h = i*self.riser
            if i in rests:
                depth = rests[i]
                self.landing(high(middle(station(distance+depth*.5)),h),self.width,depth)
                slices = ceil(depth/.46)
                for j in range(slices):
                    distance += depth/slices
                    pairs.append(station(distance))
                    heights.append(h)
                    base = max(0,h-.31) if self.spiral else 0
                    self.panel(pairs[-2],pairs[-1],h,True,0,i+j,5,(base,base))
            self.anchors.append(clean(high(middle(pairs[-1]),h+self.riser)))
            distance += self.tread
            pairs.append(station(distance))
            heights.append(h+self.riser)
            bases = (max(0,h-.31),max(0,h+self.riser-.31)) if self.spiral else (0,0)
            self.panel(pairs[-2],pairs[-1],h+self.riser,False,self.riser,i,5,bases)
        self.edges(pairs,heights,not self.spiral)
        self.exits.append(clean(high(middle(pairs[-1]),self.height)))
        self.meta.update(center=[radius,0,0],sweep=distance/radius)

    def arc(self):
        inner, degrees = map(int,re.fullmatch(r'r(\d+)a(\d+)',self.v).groups())
        self.measure(9,int(self.size[1:])/10)
        radius = inner+self.width*.5
        extra = math.radians(degrees)*radius-self.tread*self.n
        # Four short flights for the long quays, two for the tight corner.
        cuts = (4,) if extra<3.3 else (3,6) if extra<8 else (2,5,7)
        self.radial(radius,{i:extra/len(cuts) for i in cuts})

    def spiral_open(self):
        self.measure(22 if self.size=='h36' else 44,1.44)
        radius = 1.36
        self.radial(radius,{i:1.2 for i in range(11,self.n,11)})
        # The circular hub overlaps the inner edge of each wedge, avoiding
        # hairline gaps even along the chords of the reduced polygon version.
        core = dict(stonePier='retainAshlar',treeTrunk='bark',ironCore='castIron')[self.v]
        r = radius-self.width/2+.045
        height = self.height+.52
        if self.v=='treeTrunk':
            profile = [(0,r+.08),(.36,r+.02),(height*.4,r),(height*.85,r+.015),(height,r)]
        else:
            profile = [(0,r),(height,r)]
        c.lathe('Hub',(radius,0,0),profile,core,12 if self.far else 24)
        c.lathe('Crown',(radius,height,0),[(0,r),(.12,r+.1),(.21,r+.1),(.32,r-.04)],self.cap,16)
        if self.rich:
            for i in range(1,self.n,5):
                y = i*self.riser
                c.lathe('Hoop',(radius,y,0),[(0,r),(.026,r+.038),(.10,r+.038),(.125,r)],self.rail,16)
            for i in range(12):
                a = i*pi/6
                rad = point(cos(a),sin(a))
                p = point(radius,0)+rad*r
                self.post(p,rad,0,height,.103,self.wall,.074)
            # Stone corbels / timber braces below the rising outer stringer.
            for i in range(5,self.n,3):
                x,y,z = self.anchors[i]
                radial = (point(x,z)-point(radius,0)).normalized()
                a = high(point(radius,0)+radial*r,y-.81)
                b = high(point(x,z)+radial*.76,y-.31)
                c.beam('Knee',a,b,.083,self.bar,6)


    def fan(self):
        # Successive concentric flights. The promenade between them is a
        # continuous annular terrace, not a flat rectangle through the treads.
        steps = 3 if self.size=='h15' else 6
        sweep = {'half':pi,'third':2*pi/3,'quarter':pi/2}[self.v]
        sectors = {'half':16,'third':14,'quarter':12}[self.v]
        depth = steps*3*self.tread+2.4
        radius = max(7/sin(sweep/2),depth+1.38)
        self.measure(steps*3,(radius-depth)*sweep)
        self.meta.update(center=[0,0,-radius],sweep=sweep,entryWidth=radius*sweep)
        def course(distance):
            r = radius-distance
            pts = []
            for j in range(sectors+1):
                a = sweep*(j/sectors-.5)
                pts.append(point(r*sin(a),r*cos(a)-radius))
            return pts
        def shoulder(pts):
            # Retain the radial tangent on both sides even on the 180° fan.
            for side,i in ((-1,0),(1,-1)):
                r = point(cos(sweep/2),-side*sin(sweep/2))
                lines[side].append((pts[i]+r*(.092*side),r,h))
        lines = {-1:[],1:[]}
        h = d = 0
        prev = course(0)
        shoulder(prev)
        for i in range(self.n):
            if i and i%steps==0:
                self.landing(point(0,-d-.6)+c.UP*h,(radius-d-.6)*sweep,1.2)
                new = course(d+1.2)
                for j in range(sectors):
                    self.panel(prev[j:j+2],new[j:j+2],h,True,0,i+j,3,
                               edges=(j==0,j==sectors-1))
                if self.rich:
                    # A double key line follows each landing, with a rosette
                    # at the central axis and a pale keystone on either wing.
                    for offset in (.09,1.07):
                        a,b = course(d+offset),course(d+offset+.045)
                        for j in range(sectors):
                            mat = self.rail if (j+1)%4 else self.trim
                            self.face(mat,[high(p,h+.003) for p in (a[j],a[j+1],b[j+1],b[j])])
                    self.medallion(point(0,-d-.6),h,.41)
                prev = new
                d += 1.2
                shoulder(prev)
            self.anchors.append(clean(high(prev[sectors//2],h+self.riser)))
            d += self.tread
            h += self.riser
            new = course(d)
            for j in range(sectors):
                self.panel(prev[j:j+2],new[j:j+2],h,False,self.riser,i,3,
                           edges=(j==0,j==sectors-1))
            prev = new
            if (i+1)%steps==0:
                shoulder(prev)
        self.exits.append(clean(high(prev[sectors//2],self.height)))
        for line in lines.values():
            self.fence(line)


BUILDERS = {
    'stairStraight': Stair.straight, 'stairArc': Stair.arc,
    'stairFan': Stair.fan, 'stairDogleg': Stair.dogleg,
    'stairSwitchback': Stair.switchback, 'stairSpiralOpen': Stair.spiral_open,
}


def export(spec, far):
    c.reset()
    model = Stair(spec,far)
    BUILDERS[spec['family']](model)
    steps, mount = model.finish()
    name = spec['lod1' if far else 'file']
    path = OUTPUT / name
    stats = c.export_glb(path, ground=False, max_bytes=1_500_000,
                         max_triangles=16000 if spec['lod1'] else 1500)
    lo,hi = stats['bounds']
    assert abs(lo[1])<1e-5 and abs(hi[1]-model.height-1.075)<1e-5, (name,lo,hi)
    record = dict(file='v4_stairs/'+name, bytes=stats['bytes'], bounds=[clean(lo),clean(hi)],
                  dimensions=clean([b-a for a,b in zip(lo,hi)]), materials=stats['materials'],
                  sha256=hashlib.sha256(path.read_bytes()).hexdigest())
    return record, stats, steps, mount


def generate(spec):
    rec, stats, steps, mount = export(spec,False)
    triangles = dict(lod0=stats['triangles'])
    if spec['lod1']:
        small, lod, other_steps, other_mount = export(spec,True)
        assert (other_steps,other_mount)==(steps,mount)
        triangles['lod1'] = lod['triangles']
        assert 5*triangles['lod1']<=2*triangles['lod0'], (spec['id'],triangles)
        for b1,b2 in zip(stats['bounds'],lod['bounds']):
            assert all(abs(a-b)<1e-5 for a,b in zip(b1,b2)), (spec['id'],b1,b2)
        rec['lod1'] = small
    fallback = {'stairSpiralOpen':'spiralStair','stairDogleg':'switchbackStair',
                'stairSwitchback':'switchbackStair'}.get(spec['family'],'straightStair')
    rec.update(part=None, tier=2, family=spec['family'], variant=spec['variant'],
               nominalDimensions=spec['dims'],
               anchor=spec['anchor'], collider=spec['collider'], walk=spec['walk'],
               lights=[], pivots=[], mount=mount, steps=steps, triangles=triangles,
               fallback=fallback, usedBy=[])
    print(spec['id'],triangles,flush=True)
    return rec


def verify(entries):
    """Read actual index counts, material bindings, attribute layout and digests."""
    files = set()
    for item in entries.values():
        for key in item['triangles']:
            rec = item if key=='lod0' else item[key]
            path = OUTPUT.parent / rec['file']
            binary = path.read_bytes()
            assert len(binary)==rec['bytes']<=1_500_000
            assert hashlib.sha256(binary).hexdigest()==rec['sha256']
            magic,version,size,n,kind = struct.unpack_from('<4sIII4s',binary)
            assert (magic,version,size,kind)==(b'glTF',2,len(binary),b'JSON')
            doc = json.loads(binary[20:20+n])
            assert [m['name'] for m in doc['materials']]==rec['materials']
            count = 0
            for mesh in doc['meshes']:
                for prim in mesh['primitives']:
                    assert set(prim['attributes'])=={'POSITION','NORMAL','TEXCOORD_0','COLOR_0'}
                    count += doc['accessors'][prim['indices']]['count']
            assert item['triangles'][key]*3==count
            files.add(path)
    assert len(files)==96 and files==set(OUTPUT.glob('*.glb'))


def main():
    rows = json.loads(SOURCE.read_text(encoding='utf8'))['assets']
    specs = [row for row in rows if row['kit']=='arch' and row['family'] in BUILDERS]
    assert Counter(s['family'] for s in specs)==dict(stairStraight=20,stairArc=12,stairFan=6,
        stairDogleg=9,stairSwitchback=6,stairSpiralOpen=6)
    assert sum(bool(s['lod1']) for s in specs)==37
    entries = {s['id']:generate(s) for s in specs}
    doc = dict(version=1,kit='arch',up='+Y',front='+Z',unit='m',assets=entries)
    verify(entries)
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(doc,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf8')
    print('Verified 59 stairs and 37 LOD1 models.',flush=True)


if __name__=='__main__':
    main()

