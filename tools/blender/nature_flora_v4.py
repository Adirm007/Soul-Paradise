"""Blender 4.5.14 -b -P tools/blender/nature_flora_v4.py [-- --check].

Original metre-scale tree, ground cover, exposed root and framing modules.
The skeleton is sampled once per deterministic seed at both distances.
"""
import hashlib
import json
from collections import Counter, defaultdict
from math import cos, sin, pi, tau, isfinite
from pathlib import Path
import struct
import sys

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy
from mathutils import Vector as V, Matrix
import common as c
from kit_nature import stem, radial, petals, X, Y, Z, O, PHI

BASE = HERE.parents[1]
KIT = BASE / "web/world/scene-assets/models/nature"
OUT = KIT / "v4_flora"
MANIFEST = HERE / "v4_manifests/nature_flora.json"
SPEC = BASE / "docs/v4-map-overhaul/design-spec/data/assets.v4.json"
SUSPENDED = {"hangingBranch", "eaveCorner", "archSpandrel", "canopyEdge",
             "icicles", "lanternFront"}
FAMILIES = dict(tree=27, shrub=16, rootSystem=8, foregroundFrame=8)
LIMIT = 1_500_000
FALLBACK = dict(oak="tree.oak", pine="tree.pine", cedar="snowCedar",
    willow="tree.willow", sakura="tree.sakura", giantTrunk="tree.giant.sylvane",
    deadTree="fenSnag", bambooClump="cedar.t2", palm="tree.willow",
    hedge="bush.1", grassTuft="grass.tuft.1", flowerBed="flowers.1",
    fern="fernBed", reed="reeds", mossClump="bush.2", mushroom="mushroom",
    ivyWall="ivy.wall", buttress="buttressRoots", rootBridge="brookBridge",
    rootMat="bankRoots", rootArch="buttressRoots", hangingBranch="frame.branch",
    eaveCorner="frame.roofEdge", archSpandrel="frame.roofEdge",
    canopyEdge="frame.leaves", rockLip="rock.m", icicles="iceShard",
    reedFront="reeds", lanternFront="frame.roofEdge")

# Outline pairs: fractions along, across. Indented edges give silhouettes
# without alpha cutouts, even when reduced to a few pixels on screen.
OUTLINES = {
    "round": [(0,0),(.24,-.72),(.68,-1),(.87,-.48),(1,0),(.75,.88),(.31,.8)],
    "spruce": [(0,0),(.28,-.77),(.92,-1),(.71,-.34),(1.12,0),
               (.76,.28),(.94,.83),(.36,1)],
    "maple": [(0,0),(.5,-1.2),(.54,-.46),(.93,-.7),(.74,-.19),(1.17,0),
              (.74,.2),(.93,.72),(.53,.46),(.49,1.18)],
    "bud": [(0,0),(.4,-1),(.91,-.66),(.84,-.03),(1,.56),(.4,.93)],
    "ivy": [(0,0),(.11,-.93),(.53,-.62),(.63,-.87),(1,0),(.55,.74),(.2,.93)],
    "lance": [(0,0),(.38,-1),(1,0),(.46,.88)]
}


class Garden:
    def __init__(self, spec, far):
        self.kind = spec["variant"]
        self.size = spec["size"]
        self.far = far
        self.rand = c.reset(int.from_bytes(hashlib.sha256(spec["id"].encode()).digest()[:4],
                                           "little")).uniform
        self.phase = self.rand(0, tau)
        self.leaves = defaultdict(lambda: ([], [], []))

    def limb(self, path, radii, mat="bark", sides=7, *, detail=False, twist=0):
        if detail and self.far:
            return
        if self.far:
            # Retain every junction on the main axis. Halve the sampling
            # density for long roots without changing their attachment points.
            if len(path) >= 7 and sides < 10:
                keep = [0, *range(2,len(path)-1,2), len(path)-1]
                path = [path[i] for i in keep]
                radii = [radii[i] for i in keep]
            sides = max(3, sides//2)
        stem(path, radii, sides, mat, flutes=twist,
             root=path[0].y==0 or path[-1].y==0)

    def blade(self, start, delta, wing, mat="leaf", shape="lance", normal=None):
        # Face the central ridge up on horizontal twigs. On pendant twigs
        # blend the folded normal with the local envelope, keeping the tips lit.
        verts, faces, normals = self.leaves[mat]
        n = delta.cross(wing).normalized()
        if normal is None:
            normal = n if n.y > 0 else -n
        if n.dot(normal) < 0:
            n, wing = -n, -wing
        i = len(verts)
        if self.far:
            wing = wing * 1.25
            coords = OUTLINES["lance"]
            faces.extend([(i,i+1,i+2), (i,i+2,i+3)])
        else:
            coords = OUTLINES[shape]
            hub = i+len(coords)
            faces.extend((i+j,i+(j+1)%len(coords),hub) for j in range(len(coords)))
        for t,s in coords:
            verts.append(start+delta*t+wing*s)
            normals.append((normal+n*.48+wing.normalized()*(s*.33)).normalized())
        if not self.far:
            verts.append(start+delta*.46+n*(wing.length*.37))
            normals.append((normal+n*.5).normalized())

    def finish(self):
        for mat,(verts,faces,normals) in self.leaves.items():
            obj = c.mesh("Folioles", verts, faces, mat, smooth=True, double_sided=True)
            obj.data.normals_split_custom_set_from_vertices([c.to_blender(n) for n in normals])

    def spray(self, p, radius, count=12, shape="round", mat="leaf", flat=.64, bias=O):
        angle = self.rand(0,tau)
        for j in range(count):
            out = radial(angle+j*PHI)
            h = (j+.5)/count
            lift = (h*1.66-.68)*flat
            width = self.rand(.32,.52)
            length = self.rand(.84,1.16)
            if self.far and j%3==1:
                continue
            front = (out*(1-.35*h*h)+Y*lift+bias)*radius
            side = out.cross(Y)
            origin = p-Y*(flat*radius*.06)
            normal = (out*.69+Y*(h*1.4-.18)).normalized()
            self.blade(origin,front*length,side*(radius*width),mat,shape,normal)

    def foot(self, r, n, reach=1.16):
        for i in range(n):
            a = self.phase+i*tau/n+self.rand(-.15,.15)
            side = radial(a)
            p = radial(a+.27)*self.rand(.78,1.12)*reach
            elbow = side*(r+.19)+Y*r*.65
            self.limb([Y*r*2.3,elbow,p*.83+Y*.085,p],
                      [r*.55,r*.43,.09,.018],"rootBark",7,twist=.12)
            self.limb([elbow,p*.53+Y*.12,p*.73+radial(a-.95)*.39],
                      [.12,.066,.013],"bark",5,detail=True)

    def deciduous(self, form):
        kind = self.kind
        willow, sakura, dead = kind=="willow", kind=="sakura", kind=="deadTree"
        r = .39 if willow else .34 if sakura else .5
        self.foot(r, 5+form)
        axis = radial(self.phase)
        lean = [.12,.86,-.61][form]
        wood = "darkWood" if dead or sakura else "bark"
        trunk = [O,Y*.63,Y*1.8+axis*.16,Y*2.7+axis*(lean-.31),
                 Y*3.64+axis*lean,Y*4.8+axis*(lean+.32)+Z*.25,
                 Y*5.81+axis*(lean-.08),Y*6.8+axis*lean+X*.48,
                 Y*7.53+axis*(lean+.44)]
        self.limb(trunk,[r*1.7,r*1.18,r,r*.94,r*.77,.24,.17,.104,.045],
                  wood,12,twist=.16)
        count = [10,12,9][form]
        for i in range(count):
            t = i/(count-1)
            j = min(7, int(2+5.6*t)) if form!=2 else int(3+4.6*t)
            p = trunk[j]
            a = self.phase+i*PHI+self.rand(-.26,.26)
            out = radial(a)
            side = out.cross(Y)
            reach = (2.53-1.2*t)*self.rand(.82,1.07)
            elbow = p+out*(reach*.48)+Y*self.rand(.35,1.24)
            end = p+out*reach+Y*(self.rand(1.61,2.3)-t*.8)
            crook = elbow.lerp(end,.63)+side*.31-Y*(.24 if sakura else .05)
            self.limb([p,elbow,crook,end],[.227-.11*t,.14-.06*t,.08,.034],wood,8)
            for k in (-1,1):
                q = crook if k==1 else elbow
                tip = end+side*(k*self.rand(.56,1.03))+Y*self.rand(-.29,.97)-out*.19
                node = q.lerp(tip,.51)+out*.24
                self.limb([q,node,tip],[.089,.066,.015],wood,6)
                if dead:
                    for l in (-1,1):
                        spur = tip+out*.35+side*(.29*l)+Y*self.rand(.27,.9)
                        self.limb([node,tip+side*(.08*l),spur],[.041,.028,.007],
                                  "cedarWood" if l==1 else wood,5,detail=(l==-1))
                    continue
                self.crown(tip, self.rand(.82,1.21),form,i+k)
            if dead:
                # Splintered pale heartwood on the broken side of the bough.
                self.limb([end,end+out*.08+Y*.25],[.042,.005],"wood",5,detail=True)
            else:
                self.crown(end,1.23,form,i)
            if willow:
                for k in (-1,0,1):
                    source = end if k==0 else crook
                    bow = source+out*.56+side*(.38*k)+Y*.11
                    tail = bow+out*.22+Y*(-self.rand(1.8,3.61))
                    tail.y = max(.97,tail.y)
                    self.limb([source,bow,tail],[.036,.026,.007],"bark",4)
                    for u in range(7):
                        if self.far and u%2:
                            continue
                        e = bow.lerp(tail,u/7)
                        sign = (-1)**(u//2 if self.far else u)
                        self.blade(e,side*(.21*sign)-Y*.82,out*.17)
                        if not self.far and u in (1,4):
                            self.blade(e,out*.38-Y*.65,side*.105)
        if not dead:
            self.crown(trunk[-1],1.17,form,0)

    def crown(self,p,r,form,i):
        if self.kind=="sakura":
            if form==2:
                self.spray(p,r,12,"maple", "lacquerRed" if i%4 else "terracotta",.46)
            else:
                self.spray(p,r,15,"bud","paper",.74)
                self.spray(p-Y*.21,r*.76,6,"bud","velvet" if i%3==0 else "paper",.53)
                if not self.far:
                    for k in range(3):
                        d = radial(i+k*PHI)
                        petals(p+d*r*.66,(d+Y*.6).normalized(),.21,"velvet" if k==0 else "paper",5)
        elif self.kind=="willow":
            self.spray(p,r,11,"lance",flat=.48)
        else:
            self.spray(p,r,15,"round","leaf" if i%5 else "moss",.85)

    def evergreen(self, form):
        # Alternating whorls for cedars, an exposed elbow and leeward pads for pines.
        pine = self.kind=="pine"
        snow = not pine and form!=0
        self.foot(.32,5)
        drift = radial(self.phase) if not pine else radial([.44,2.84,3.68][form])
        line = []
        for j in range(11):
            t = j/10
            bend = [2.45*t*t, 1.18*sin(2.5*pi*t)*t+1.2*t, 3.65*t**1.6][form]
            line.append(Y*(t*8.45)+drift*(bend if pine else .13*sin(8*t))+
                        drift.cross(Y)*(.12*sin(t*11)))
        self.limb(line,[.49,.35,.31,.27,.24,.21,.18,.15,.118,.08,.024],
                  "bark" if pine else "cedarWood",11,twist=.13)
        first = [4,3,5][form] if pine else [2,2,3][form]
        for j in range(first,10):
            f = (j-first)/(10-first)
            for k in range(3 if pine else 5):
                a = self.phase+PHI*j+k*tau/(3 if pine else 5)
                side = radial(a)
                span = self.rand(.83,1.09)*(2.28-1.64*f)
                shift = drift*(1.28 if pine else 0)
                start = line[j]
                end = start+side*span+shift
                end += Y*(.21+sin(5*a)*.4 if pine else -.41*(1-f))
                elbow = start.lerp(end,.45)-Y*.26
                self.limb([start,elbow,end],[.128-.07*f,.08-.04*f,.026],"bark",6)
                for hand in (1,-1):
                    tip = elbow.lerp(end,.68)+side.cross(Y)*(.46*hand)+Y*.22
                    self.limb([elbow,tip],[.054,.012],"bark",5,detail=True)
                radius = (.55+.65*(1-f))*(1.14 if pine else 1)
                self.spray(end,radius,10,"spruce",flat=.46,bias=side*.25)
                self.spray(elbow,radius*.9,8,"spruce",flat=.52)
                if snow and (form==2 or k!=2):
                    self.spray(end+Y*radius*.22,radius*.93,7,"spruce","driftSnow",.34,side*.23)
        self.spray(line[-1], .96, 16, "spruce", "snow" if snow else "leaf",
                   .62 if pine else 1.2)

    def bamboo(self, form):
        for i in range([6,8,5][form]):
            a = self.phase+i*PHI
            out = radial(a)
            r = self.rand(.073,.131)
            base = out*self.rand(.11,.84)
            h = 8.45 if i==0 else self.rand(4.31,8.36)
            lean = out*self.rand(.64,1.56)+X*[0,1.57,-2.1][form]
            nodes = [base+Y*(h*t/8)+lean*(t/8)**1.42 for t in range(9)]
            self.limb(nodes,[r*(1.2-.65*t/8) for t in range(9)],"bamboo",8)
            for j in range(1,9):
                p = nodes[j]
                if not self.far:
                    d = (p-nodes[j-1]).normalized()*.032
                    self.limb([p-d,p+d],[r*(1.39-j*.08),r*(1.26-j*.08)],"cedarWood",6)
                if 4<=j<=8:
                    v = radial(a+pi*j+.54)
                    tip = p+v*self.rand(.69,1.32)+Y*.34
                    self.limb([p,p.lerp(tip,.51)+Y*.27,tip],[.044,.027,.01],"bamboo",5)
                    for k in range(10):
                        delta = radial(a+pi*j+.54+sin(k*PHI)*1.3)
                        self.blade(tip.lerp(p,(k%3)*.2),delta*self.rand(.48,.89)
                                   -Y*self.rand(.06,.59),delta.cross(Y)*.143)

    def pinnate(self,base,out,length,height,sag,width,pairs,mat):
        points = [base+out*(length*t)+Y*(height*t+sag*t*(1-t))
                  for t in (k/pairs for k in range(pairs+1))]
        self.limb(points,[width*(.115-.094*j/pairs) for j in range(pairs+1)],mat,5)
        for j,p in enumerate(points[:-1]):
            if j==0 and base.y==0:
                continue
            t = (j+.5)/pairs
            side = out.cross(Y)*(width*(.48+.62*sin(t*pi))*(1-.53*t*t))
            for k in (1,-1):
                scale = self.rand(.86,1.2)
                if self.far and j%3==1:
                    continue
                self.blade(p,side*(k*scale)+out*(length*.23)-Y*(width*.39),
                           (points[j+1]-p)*(.83 if self.far else .62),"leaf",
                           normal=(Y+out*t).normalized())

    def palm(self,form):
        for k in range([1,2,1][form]):
            lean = radial(self.phase)*[.81,-1.45 if k else 1.15,2.55][form]
            path = [Y*(j*(.84 if k==0 else .57))+lean*(1-cos(pi*j/8))*.5
                    +Z*(sin(j*pi/8)*.39) for j in range(9)]
            self.limb(path,[.42,.31,.26,.22,.204,.19,.194,.23,.34],"bark",10)
            for j in range(8):
                for t in (.33,.78):
                    p = path[j].lerp(path[j+1],t)
                    r = .22+.009*(4-j)**2
                    self.limb([p,p+(path[j+1]-path[j])*.15],[r,r+.058],
                              "cedarWood",8,detail=True)
            hub = path[-1]
            for j in range(15 if form!=1 else 11):
                t = (j%5)/4
                self.pinnate(hub,radial(self.phase+j*PHI),self.rand(2.51,3.08)-t,
                             t*3.15-1.81,4.83-t*2,.58,10,"bamboo")
            for j in range(5):
                p = hub+radial(j*PHI)*.31
                self.limb([p-Y*.41,p-Y*.21,p],[.079,.162,.098],"rootBark",7,detail=True)

    def giant(self,form):
        path = [O, Y*.7, Y*2.4, Y*4.4+X*.18, Y*6.5+Z*.16, Y*9+X*(form-.6)*.39]
        r = [2,1.58,1.19,1.04,.95,.85]
        self.limb(path,r,"bark",18,twist=.22)
        for j in range(10+form):
            a = self.phase+j*PHI
            # Buttress blades grow into separate twisted flutes above the collar.
            start = path[2]+radial(a)*.89
            bend = radial(a+.26)*1.97+Y*.78
            toe = radial(a+.11)*self.rand(2.7,3.3)
            self.limb([path[5]+radial(a-.49)*.71,path[4]+radial(a-.25)*.79,
                       path[3]+radial(a)*.89,start,bend,toe*.84+Y*.27,toe],
                      [.18,.23,.28,.44,.37,.25,.042],"rootBark",9,twist=.18)
            self.limb([start,bend+radial(a+.5)*.15,toe+radial(a+1.6)*.61],
                      [.2,.17,.025],"moss",6,detail=True)
            if j%2:
                p = path[3+j%3]
                elbow = p+radial(a)*1.56-Y*.13
                tip = elbow+radial(a+.33)*.72+Y*.72
                self.limb([p,elbow,tip],[.58,.32,.18],"bark",9,twist=.24)
                self.spray(tip,.93,14,"round")
            for k in range(3):
                p = bend.lerp(start,k*.28)
                self.spray(p,.52,8,"round","moss",.43)

    def tree(self):
        form = "abc".index(self.size)
        if self.kind in {"pine","cedar"}:
            self.evergreen(form)
        elif self.kind=="bambooClump":
            self.bamboo(form)
        elif self.kind=="palm":
            self.palm(form)
        elif self.kind=="giantTrunk":
            self.giant(form)
        else:
            self.deciduous(form)


    def reeds(self, n, width, height):
        for j in range(n):
            p = X*width*((j+.5)/n-.5)+Z*self.rand(-.25,.25)
            d = radial(j*PHI)
            tip = p+Y*height*self.rand(.41,1)+X*.21+d*.16
            self.limb([p,p.lerp(tip,.61)-X*.09,tip],[.028,.016,.009],"grass",4)
            for k in range(4):
                root = p.lerp(tip,k*.16)
                out = radial(j*PHI+k*2.6)
                self.blade(root,out*.32+(tip-p)*.53,out.cross(Y)*.052,"leaf")
            if j%3!=1:
                v = (tip-p).normalized()
                self.limb([tip-v*.09,tip,tip+v*.19,tip+v*.24],
                          [.016,.051,.042,.007],"thatch" if j%2 else "bark",5)

    def shrub(self):
        big = self.size=="m"
        kind = self.kind
        if kind=="reed":
            self.reeds(15 if big else 10,1.22,1.34)
        elif kind=="fern":
            for j in range(10 if big else 7):
                out = radial(j*PHI+self.phase)
                self.pinnate(O,out,self.rand(.43,.91),self.rand(.11,.61),
                             self.rand(.72,1.64),.16,7,"grass")
        elif kind=="ivyWall":
            for j in range(7 if big else 5):
                origin = X*(j*.24)+Z*self.rand(-.08,.08)
                axis = Y*self.rand(.46,1.33)+X*(.44 if big else -.21)
                path = [origin+axis*(t/7)+X*(.096*sin(j+1.4*t)) for t in range(8)]
                self.limb(path,[.024-.0024*u for u in range(8)],"moss",4)
                for k,p in enumerate(path):
                    if k==0:
                        continue
                    for sign in (-1,1):
                        drop = min(p.y*.64,self.rand(.05,.17))
                        self.blade(p,X*(sign*.14)-Y*drop+Z*.079,
                                   V((.044*sign,min(.087,p.y*.57),.014)),"leaf","ivy",Z)
        elif kind=="grassTuft":
            for i in range(9 if big else 5):
                p = radial(i*PHI)*self.rand(.05,.52)
                h = self.rand(.46,.88)
                for j in range(17):
                    v = radial(j*PHI+i)
                    bend = p+v*.089+Y*(h*.45)
                    tip = p+v*self.rand(.09,.38)+Y*self.rand(.28,h)+X*(.19 if big else 0)
                    self.blade(p,tip-p,v.cross(Y)*self.rand(.019,.061),"grass" if j%3 else "leaf")
                if i%2:
                    self.limb([p,bend,tip+Y*.15],[.02,.016,.025],"thatch",4)
        elif kind=="hedge":
            for i in range(10 if big else 8):
                base = X*(i*.17)+Z*(sin(i*PHI)*.23)
                tip = base+Y*(self.rand(.38,.83) if big else .55)
                self.limb([base,tip],[.043,.021],"bark",4)
                self.spray(tip,.46,13,"round","leaf" if i%3 else "moss",.9)
                self.spray(base+Y*.22,.29,5,"round","moss",.66)
        elif kind=="flowerBed":
            for i in range(15 if big else 10):
                out = radial(i*PHI)
                base = out*self.rand(.05,.61)
                p = base+Y*self.rand(.28,.78)+out*.12
                self.limb([base,p],[.021,.011],"grass",4)
                self.spray(base+Y*.17,.24,6,"lance")
                petals(p,(out*.6+Y).normalized(),self.rand(.09,.165),
                       ("velvet","paper","terracotta")[(i+int(big))%3],6,.42)
                c.cylinder("Pollen",p+Y*.026,.033,.05,"gold",6)
        elif kind=="mossClump":
            for i in range(12 if big else 8):
                p = radial(i*PHI)*self.rand(.1,.54)
                h = self.rand(.13,.39)
                self.limb([p,p+Y*h*.68,p+Y*h],[.22,.21,.104],"lichenRock",7,twist=.23)
                self.spray(p+Y*h,.29,9,"round","moss",.58)
                if i%2:
                    self.limb([p+Y*h,p+Y*(h+.18)+X*.04],[.008,.023],"grass",4)
        elif kind=="mushroom":
            for i in range(10 if big else 7):
                out = radial(i*PHI)
                p = out*self.rand(.14,.69)
                h = self.rand(.15,.57)
                cap = p+Y*h+out*.112
                self.limb([p,p+Y*h*.4,cap],[.078,.047,.04],"paper",6)
                r = .09+h*.31
                profile = [(-r*.12,.047),(0,r),(r*.42,r*.82),(r*.72,r*.29)]
                c.lathe("Parasol",cap,profile,"terracotta" if big else "velvet",9)
                self.spray(p+Y*.119,.21,6,"lance","moss",.54)
        else:
            raise ValueError(kind)

    def rootSystem(self):
        # Ground fans, interlocking surface runners and two different spans.
        # The bridge bears a broad low saddle, the arch has an open centre.
        large = self.size=="s12"
        if self.kind=="buttress":
            self.limb([O,Y*.69,Y*1.8,Y*2.86],[1.42,1.26,.93,.85],
                      "bark",16,twist=.24)
            n = 12 if large else 9
            for i in range(n):
                a = self.phase+i*tau/n
                out = radial(a)
                w = out.cross(Y)
                p = out*self.rand(2.61,3.54)
                path = [out*.72+Y*2.68,out*1.19+Y*1.68,out*1.63+Y*.93+w*.22,
                        p*.76+Y*.34+w*.17,p+Y*.09,p+out*.31-w*.17]
                self.limb(path,[.24,.35,.39,.32,.14,.04],"rootBark",10,twist=.21)
                self.limb([path[1],path[2]+w*.24,path[3]+w*.41,p+w*.78],
                          [.13,.18,.14,.018],"bark",6,detail=True)
                self.spray(path[3]+Y*.18,.53,9,"round","moss")
        elif self.kind=="rootMat":
            for i in range(13 if large else 10):
                a = self.phase+i*PHI
                v = radial(a)
                side = v.cross(Y)
                path = [v*(j*.47-.89)+side*(sin(j*.95+i)*.38)
                        +Y*(.11+(1-j/9)**2*.52+.09*sin(i+j)) for j in range(9)]
                path[-1].y = 0
                self.limb(path,[.26,.39,.36,.28,.24,.17,.12,.08,.025],"rootBark",
                          8,twist=.17)
                for j in (3,5):
                    toe = path[j]+v*.74+side*((-1)**i*.66)
                    toe.y = 0
                    self.limb([path[j],toe.lerp(path[j],.63)+side*.26,toe],
                              [.14,.11,.013],"bark",6,detail=True)
                self.spray(path[4]+Y*.15,.42,11,"round","moss")
        else:
            arch = self.kind=="rootArch"
            count = (4 if large else 3) if arch else (8 if large else 6)
            for i in range(count):
                z = (i-(count-1)/2)*.4
                path = []
                for j in range(15):
                    t = j/14
                    arc = sin(t*pi)
                    x = -2.6*cos(t*pi) if arch else 6*t-3
                    y = arc*(2.53 if arch else .85)+.17
                    path.append(V((x+.13*sin(9*t+i),y+.11*cos(12*t+i),
                                   z+.23*sin(t*12+i*2.2))))
                path[0].y = path[-1].y = 0
                self.limb(path,[.28+.1*cos(j*pi/7) for j in range(15)],
                          "rootBark",9,twist=.16)
                braid = [p+V((.1*cos(j),.23*sin(j+i),.21*cos(j+i)))
                         for j,p in enumerate(path)]
                self.limb(braid,[.09]*15,"bark",6,detail=True)
                for j,direction in ((0,-1),(-1,1)):
                    p = path[j]
                    for hand in (-1,1):
                        v = X*(direction*.63)+Z*(hand*.76)
                        end = p+v
                        end.y = 0
                        self.limb([p,p+v*.54+Y*.17,end],[.23,.18,.028],
                                  "bark",7,detail=hand==-1)
                    self.spray(p+Y*.24,.63,10,"round","moss")
                if arch:
                    for j in (3,5,8,11):
                        self.spray(path[j]+Y*.21,.53,10,"round","moss")
                        if i==count-1:
                            p = path[j]+Z*.12
                            self.limb([p,p+Z*.32-Y*.31,p+Z*.38-Y*self.rand(.5,1.1)],
                                      [.073,.039,.012],"moss",5,detail=True)


    def foregroundFrame(self):
        kind = self.kind
        if kind=="reedFront":
            self.reeds(21,4,2.68)
        elif kind in {"hangingBranch","canopyEdge"}:
            weeping = kind=="hangingBranch"
            spine = [V((j*.5-2,-.14*j-.36*sin(j*.51),.16*sin(j))) for j in range(9)]
            self.limb(spine,[.25-.026*j for j in range(9)],"wood",9,twist=.18)
            for j,p in enumerate(spine):
                elbow = p+V((.3,-.26,(-1)**j*.29))
                tip = elbow+V((.13,-self.rand(.66,2.11),.12))
                if weeping:
                    self.limb([p,elbow,tip],[.06,.036,.009],"wood",5)
                    for k in range(12):
                        out = radial(k*PHI)
                        self.blade(elbow.lerp(tip,k/12),out*.24-Y*.61,out.cross(Y)*.14)
                    self.spray(elbow,.38,6,"ivy")
                else:
                    self.limb([p,elbow,tip.lerp(elbow,.64)],[.101,.071,.024],"wood",6)
                    self.spray(elbow,.81,10,"round",flat=1.16)
                    self.spray(p,.67,5,"ivy","moss")
        elif kind=="rockLip":
            for j in range(11):
                p = V((j*.37-2,0,self.rand(-.16,.16)))
                h = .46+2.12*(abs(j-5)/5)**2+self.rand(.01,.47)
                edge = p+Y*h+X*.13
                self.limb([p,edge.lerp(p,.52)+Z*.11,edge],
                          [.51,.38,.29],"stone" if j%3 else "lichenRock",7,twist=.32)
                self.spray(edge,.42,8,"ivy","moss",.42)
                for k in range(4):
                    v = radial(k*PHI+j)
                    self.blade(edge,v*.23+Y*.56,v.cross(Y)*.095,"grass")
        elif kind=="icicles":
            # Scalloped snow cornice over two staggered rows of tapered teeth.
            spine = [X*(j*.4-2)+Y*(.16*sin(j)) for j in range(11)]
            self.limb(spine,[.37+.068*sin(j*PHI) for j in range(11)],"driftSnow",9)
            for j in range(31):
                top = X*(j*.13-1.95)+Z*((-1)**j*.155)
                length = self.rand(.46,1.65)*(.74+.88*abs(cos(j*.32)))
                tip = top-Y*length+X*self.rand(-.09,.09)
                self.limb([top,top.lerp(tip,.29),top.lerp(tip,.69),tip],
                          [.158,.117,.059,.005],"ice" if j%4 else "frost",5)
        elif kind=="lanternFront":
            line = [V((i*.4-2,.028*(i-5)**2,.14*sin(i*.72))) for i in range(11)]
            self.limb(line,[.036]*11,"ropeHemp",6)
            for j,p in enumerate(line[1::2]):
                hub = p-Y*(.77+.19*(j%2))
                self.limb([p,hub],[.019,.017],"wood",5)
                c.lathe("Ribbed paper",hub,[(-.43,.17),(-.34,.28),(-.08,.34),
                        (.22,.33),(.37,.24),(.41,.16)],"paper" if j%2 else "lacquerRed",9)
                for h in (-.43,.42):
                    c.cylinder("Collar",hub+Y*h,.19,.079,"wood",8)
                for h in (-.26,.18):
                    c.cylinder("Gilding",hub+Y*h,.309 if h<0 else .343,.032,"brass",8)
                self.limb([hub-Y*.46,hub-Y*.61,hub-Y*.91],[.05,.032,.107],"velvet",6)
        elif kind=="eaveCorner":
            # Curved fascia laid under individually rounded tile courses.
            path = [V((j*.25-2,.92*(j/16)**4,.24)) for j in range(17)]
            c.trim("Fascia",path,.235,.48,"wood")
            c.trim("Vermilion", [p-Y*.09+Z*.19 for p in path],.051,.19,"lacquerRed")
            for j,p in enumerate(path):
                start = p-Z*.88+Y*.47
                self.limb([start,p+Y*.21,p+Y*.15+Z*.34],
                          [.176,.142,.127],"yoimiBlackTile",6)
                c.beam("Tile end",p+Y*.15+Z*.33,p+Y*.15+Z*.4,.083,"brass",5)
                if j%3==0:
                    c.box("Rafter",p-Y*.17-Z*.28,(.17,.24,.95),"wood")
            for j in (1,4,13):
                p = path[j]
                q = p-Y*(.97 if j!=4 else .68)
                self.limb([p,q],[.022,.021],"ropeHemp",4)
                c.lathe("Bell",q,[(-.15,.16),(.04,.106),(.136,.038)],"verdigrisCopper",8)
                c.box("Wish",q-Y*.38,(.112,.51,.02),"paper")
        elif kind=="archSpandrel":
            # A quarter arch with recessed ribs, springer, keystone and ivy.
            path = [V((-1.74*cos(j*pi/24),1.98*sin(j*pi/24),0)) for j in range(13)]
            c.trim("Vault",path,.54,.67,"stone")
            for z in (-.34,.34):
                for off in (-.19,.19):
                    c.trim("Moulding",[p+p.normalized()*off+Z*z for p in path],
                           .084,.12,"copingStone")
            for j,p in enumerate(path):
                key = c.box("Voussoir",p,(.53,.141,.76),"weatheredStone")
                c.rotate(key,-j*pi/24,(0,0,1),p)
            c.box("Abacus",path[0],(.87,.26,.97),"stone")
            c.box("Springer",path[0]-Y*.33,(.63,.58,.78),"weatheredStone")
            c.box("Keystone",path[-1],(.38,.78,.93),"copingStone")
            for j in (1,3,7,8,10,11):
                self.spray(path[j]+Z*.37,.35,9,"ivy",flat=1.42)
        else:
            raise KeyError(kind)



def dimensions(spec):
    # Nominal size classes reserve the planting space. Thin wall ivy and
    # low groundcovers should not be inflated to fill the class envelope.
    w,h,d = spec["dims"]
    kind = spec["variant"]
    if kind in ("rootArch","rootBridge"):
        d = w*.62 if kind=="rootBridge" else w*.49
        if kind=="rootBridge":
            h = 1.43 if w==6 else 1.98
    elif kind=="rootMat":
        h = 1.08 if w==6 else 1.4
    elif spec["family"]=="shrub":
        if kind=="ivyWall":
            d = .32
        if kind=="mossClump":
            h = .42
        if kind in {"grassTuft","flowerBed","mushroom"}:
            h = .74
    return [w,h,d]


def fit(target,suspended):
    bpy.context.view_layer.update()
    objects = list(bpy.context.scene.objects)
    points = [c.to_three(o.matrix_world @ v.co) for o in objects for v in o.data.vertices]
    lo,hi = V(list(map(min,zip(*points)))), V(list(map(max,zip(*points))))
    pivot = (lo+hi)*.5
    pivot.y = hi.y if suspended else lo.y
    size = hi-lo
    sx,sy,sz = [t/v for t,v in zip(target,size)]
    fit_matrix = Matrix.Diagonal((sx,sz,sy,1)) @ Matrix.Translation(-c.to_blender(pivot))
    for obj in objects:
        obj["projection"] = "box"
        if obj.data.has_custom_normals:
            obj.matrix_world = fit_matrix @ obj.matrix_world
        else:
            obj.data.transform(fit_matrix @ obj.matrix_world)
            obj.matrix_world = Matrix.Identity(4)
            obj.data.update()
    bpy.context.view_layer.update()


def export(spec,far):
    asset = Garden(spec,far)
    getattr(asset,spec["family"])()
    asset.finish()
    suspended = asset.kind in SUSPENDED
    fit(dimensions(spec),suspended)
    path = OUT/spec["lod1" if far else "file"]
    stats = c.export_glb(path,ground=not suspended,ao_samples=12,ao_strength=.58,
                         ao_distance=.28 if spec["family"]=="shrub" else .71,
                         max_triangles=14000 if spec["lod1"] else 1500,max_bytes=LIMIT)
    lo,hi = stats["bounds"]
    dims = [round(b-a,5) for a,b in zip(lo,hi)]
    assert max(abs(a-b) for a,b in zip(dims,dimensions(spec)))<1e-4,(path,dims)
    return dict(file="v4_flora/"+path.name,bytes=stats["bytes"],dimensions=dims,
                bounds=[[round(x,6) for x in p] for p in stats["bounds"]],
                materials=stats["materials"],sha256=hashlib.sha256(path.read_bytes()).hexdigest()),stats["triangles"]


def make(spec):
    entry,n = export(spec,False)
    kind = spec["variant"]
    entry.update(part=None,tier=2,variant=kind,family=spec["family"],size=spec["size"],
                 triangles=dict(lod0=n),nominalDimensions=spec["dims"],
                 anchor="ceiling-center" if kind in SUSPENDED else spec["anchor"],
                 collider=spec["collider"],walk=spec["walk"],lights=[],pivots=[],
                 fallback="nature."+FALLBACK[kind],usedBy=[])
    if spec["family"]=="foregroundFrame":
        entry.update(noPick=True,layer=2)
    if spec["lod1"]:
        entry["lod1"],m = export(spec,True)
        entry["triangles"]["lod1"] = m
        assert 5*m<=2*n,(spec["id"],m,n)
    print(spec["id"],entry["triangles"],flush=True)
    return entry



def inspect_glb(row,n,suspended):
    path = KIT / row["file"]
    raw = path.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==row["sha256"],path
    magic,version,size,offset,label = struct.unpack_from("<4sIII4s",raw)
    assert (magic,version,label)==(b"glTF",2,b"JSON")
    assert size==len(raw)==row["bytes"] and size<=LIMIT
    doc = json.loads(raw[20:20+offset])
    assert not doc.get("images") and "uri" not in doc["buffers"][0]
    assert [x["name"] for x in doc["materials"]]==row["materials"]
    assert set(row["materials"])<=c.ALL_MATERIALS

    def unpack(index,fmt):
        acc = doc["accessors"][index]
        view = doc["bufferViews"][acc["bufferView"]]
        start = 28+offset+view["byteOffset"]
        data = list(struct.iter_unpack("<"+fmt,raw[start:start+view["byteLength"]]))
        assert len(data)==acc["count"]
        return data

    triangles = 0
    floors = {}
    points = []
    ao = set()
    for primitive in doc["meshes"][0]["primitives"]:
        slot = doc["materials"][primitive["material"]]
        if slot["name"]=="leaf":
            assert slot["doubleSided"]
        attr = primitive["attributes"]
        xyz = unpack(attr["POSITION"],"3f")
        floors[slot["name"]] = min(p[1] for p in xyz)
        points.extend(xyz)
        idx = primitive["indices"]
        indices = unpack(idx,"H" if doc["accessors"][idx]["componentType"]==5123 else "I")
        assert len(indices)%3==0 and max(indices)[0]<len(xyz)
        triangles += len(indices)//3
        for p,norm,uv,color in zip(xyz,unpack(attr["NORMAL"],"3f"),
                                   unpack(attr["TEXCOORD_0"],"2f"),
                                   unpack(attr["COLOR_0"],"4B"),strict=True):
            assert all(map(isfinite,(*p,*norm,*uv))) and abs(V(norm).length-1)<.0001
            assert color[0]==color[1]==color[2] and color[3]==255
            ao.add(color[0])
    assert triangles==n and len(ao)>1,(path,triangles,n,len(ao))
    lo,hi = list(map(min,zip(*points))),list(map(max,zip(*points)))
    assert abs(hi[1] if suspended else lo[1])<1e-5
    if not suspended:
        support = min(y for mat,y in floors.items() if mat!="leaf")
        assert support<.01,(path,support)
    assert abs(lo[0]+hi[0])+abs(lo[2]+hi[2])<1e-4
    assert all(abs((b-a)-d)<1e-4 for a,b,d in zip(lo,hi,row["dimensions"]))


def verify(specs,assets):
    assert set(assets)=={s["id"] for s in specs}
    paths,hashes,ratios,sizes = set(),set(),[],[]
    old = json.loads((KIT/"manifest.json").read_bytes())["assets"]
    for spec in specs:
        entry = assets[spec["id"]]
        assert entry["part"] is None and entry["fallback"] in old
        assert entry["tier"]==2 and entry["family"]==spec["family"]
        suspended = spec["variant"] in SUSPENDED
        assert entry["anchor"]==("ceiling-center" if suspended else spec["anchor"])
        if spec["family"]=="foregroundFrame":
            assert entry["noPick"] is True and entry["layer"]==2
        tri = entry["triangles"]
        assert bool(spec["lod1"])==("lod1" in entry)==(tri["lod0"]>1500)
        if spec["lod1"]:
            ratios.append(tri["lod1"]/tri["lod0"])
            assert ratios[-1]<=.4 and entry["dimensions"]==entry["lod1"]["dimensions"]
        for key,n in tri.items():
            row = entry if key=="lod0" else entry["lod1"]
            assert row["file"]=="v4_flora/"+spec["file" if key=="lod0" else key]
            inspect_glb(row,n,suspended)
            paths.add(KIT/row["file"])
            hashes.add(row["sha256"])
            sizes.append(row["bytes"])
    assert paths==set(OUT.glob("*.glb"))
    assert len(ratios)==35 and len(paths)==len(hashes)==94
    print(f"Blender {bpy.app.version_string}: {len(assets)} entries + {len(ratios)} LOD1, "
          f"{len(hashes)} unique GLBs and verified SHA-256. Max ratio {max(ratios):.4%}, "
          f"peak {max(sizes)} bytes, total {sum(sizes)} bytes.",flush=True)


def main():
    specs = [s for s in json.loads(SPEC.read_bytes())["assets"]
             if s["kit"]=="nature" and s["family"] in FAMILIES]
    assert Counter(s["family"] for s in specs)==FAMILIES
    if "--check" in sys.argv:
        verify(specs,json.loads(MANIFEST.read_bytes())["assets"])
        return
    assets = {s["id"]:make(s) for s in specs}
    verify(specs,assets)
    doc = dict(version=1,kit="nature",up="+Y",front="+Z",unit="m",assets=assets)
    MANIFEST.parent.mkdir(exist_ok=True)
    MANIFEST.write_text(json.dumps(doc,indent=2,ensure_ascii=False)+"\n",encoding="utf8")


if __name__=="__main__":
    main()
