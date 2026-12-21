"""Soul Paradise 建筑套件。Blender 4.5.14 -b -P tools/blender/kit_architecture.py

单位 m，Y 向上，+Z 正面。只读 cityPartDimensions，生成原创建筑几何。
-- --check 只读回验。-- --only arch.<id> ... 增量重做，仍检查整套。
"""
from hashlib import sha256
import json
from math import atan2, cos, hypot, isfinite, pi, sin, sqrt, tau
from pathlib import Path
import re
import struct
import sys
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector, Matrix

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as c

ROOT = Path(__file__).resolve().parents[2] / 'web/world/scene-assets'
OUT = ROOT / 'models/arch'
PARTS = """spire roseWindow archBridge chimney gallery greenhouse dome lift redBrick
nagaya torii arch vaultRib column straightStair switchbackStair spiralStair railing
pitchedRoof hipRoof pagodaRoof stainedWindow paperWindow glassWindow doorFrame
drawbridge balcony stoneArchway clockFace giantBell sundial""".split()
SINGLE = {'chimney', 'clockFace', 'giantBell', 'sundial'}
LANDMARKS = {'spire', 'dome', 'giantBell', 'archBridge', 'drawbridge', 'stoneArchway'}
VARIANTS = """pitchedRoof.blackwell hipRoof.yoimi pagodaRoof.yoimi torii.yoimi
archBridge.blackwell stoneArchway.alden redBrick.yoimi dome.mornhall
balcony.blackwell glassWindow.blackwell""".split()
CITIES = 'blackwell yoimi alden ashport kalmor mornhall sylvane velk'.split()
EXTRAS = ['eave.' + city for city in CITIES] + [
    'cornice', 'quoin', 'windowBox', 'dormer', 'ridgeCap', 'stepRun.stone',
    'quayWall', 'toriiSteps.yoimi']
ANCHORS = dict(roseWindow='center', clockFace='center', archBridge='deck-center',
               drawbridge='deck-center', dome='spring-center')
BOTH = (-1, 1)
UP, FRONT, RIGHT = c.UP, c.FRONT, c.RIGHT


def seq(n):
    return [i/n for i in range(n+1)]


def block(m, x, y, z, w, h, d, bevel=.024, top=None):
    """矩形梁四十五度分角的两段圆边。三条边在角点共用同一顶点。
    6 张平面 UV 岛各自延伸到高光线，不给每一小段倒角拆新的 UV 岛。
    """
    scale = Vector((w,h,d))*.5
    inset = min(bevel,.92*min(scale))
    mid = inset*(1-sqrt(.5))
    points = []
    for mask in range(8):
        sign = [1 if mask & (1<<i) else -1 for i in range(3)]
        points.append([v+a*(r-mid) for v,a,r in zip((x,y,z),sign,scale)])
    faces = []
    for axis in range(3):
        for side in [0,1]:
            corners=[]
            for mask in [0,1,3,2]:
                bits=[side,mask&1,mask>>1]
                corners.append(sum(bit<<((i+axis)%3) for i,bit in enumerate(bits)))
            if not side:
                corners.reverse()
            inner = []
            for idx in corners:
                inner.append(len(points))
                points.append([v+(1 if idx & (1<<i) else -1)*(r-(0 if axis==i else inset))
                               for i,(v,r) in enumerate(zip((x,y,z),scale))])
            faces.append(inner)
            for i in range(4):
                faces.append((corners[i-1],corners[i],inner[i],inner[i-1]))
    obj=c.mesh('ashlar',points,faces,m,smooth=True)
    obj['roundover']=[10]*6
    if top and top!=m:
        obj.data.materials.append(c.material(top))
        for f in obj.data.polygons[15:20]:
            f.material_index=1
    return obj


def line(m,pts,w,d,b=.02):
    sides=[]
    path=[Vector((x,y)) for x,y,_ in pts]
    for sign in BOTH:
        sides.append(inset_path(path,w*.5*sign,False))
    return relief(m,sides[0]+sides[1][::-1],pts[0][2],d,b)


def inset_path(path,d,closed=True):
    out=[]
    for j,p in enumerate(path):
        f=(p-path[j-1]).normalized()
        g=(path[(j+1)%len(path)]-p).normalized()
        if not closed and j==0: f=g
        if not closed and j==len(path)-1: g=f
        m=(f+g)/max(.28,1+f.dot(g))
        out.append(p+Vector((-m.y,m.x))*d)
    return out


def rotate(obj, radians, axis, at):
    # 不在循环里触发依赖图更新。
    pivot = Matrix.Translation(c.to_blender(at))
    obj.matrix_basis = pivot @ Matrix.Rotation(radians, 4, c.to_blender(axis)) @ pivot.inverted() @ obj.matrix_basis
    return obj


def relief(m,xy,z,depth,b=.02):
    """任意轮廓的两段倒角，截面内缩一个倒角宽，45 度腰线共用交点。"""
    n=len(xy)
    if sum(a*d-b1*c1 for (a,b1),(c1,d) in zip(xy,xy[1:]+xy[:1]))<0:
        xy=xy[::-1]
    path=list(map(Vector,xy))
    length=min((p-path[i-1]).length for i,p in enumerate(path))
    b=min(depth*.46,length*.28,b)
    mid=b*(1-sqrt(.5))
    verts=[]
    faces=[]
    groups=[]
    def add(p,d):
        verts.append((p.x,p.y,z+d))
        return len(verts)-1
    def strip(out,inside):
        faces.append(inside)
        for i in range(len(out)):
            faces.append((out[i-1],out[i],inside[i],inside[i-1]))
        groups.append(3*len(out)-2)
    # 以两端盖与 n 条压边为 UV 岛，边角不单独割缝。
    borders=[]
    for sign in BOTH:
        outer=[add(p,sign*(depth*.5-mid)) for p in inset_path(path,mid)]
        inner=[add(p,sign*depth*.5) for p in inset_path(path,b)]
        strip(outer[::sign],inner[::sign])
        borders.append(outer)
    for i,p in enumerate(path):
        j=(i+1)%n
        advance=(path[j]-p).normalized()*b
        a,b1=p+advance,path[j]-advance
        strip([borders[0][i],borders[0][j],borders[1][j],borders[1][i]],
              [add(q,k*(depth*.5-b)) for q,k in [(a,-1),(b1,-1),(b1,1),(a,1)]])
    obj=c.mesh('carving',verts,faces,m,smooth=True)
    obj['roundover']=groups
    return obj


def turn(m, base, profile, n=12, b=.02):
    """回转面按真实母线长制 UV。只给截面轮廓倒圆，不对经线重复切角。"""
    path=[Vector(p) for p in profile]
    smooth=[]
    for i,p in enumerate(path):
        incoming = (path[i-1]-p) if i else Vector((0,-p.y))
        outgoing = (path[i+1]-p) if i+1<len(path) else Vector((0,-p.y))
        a = incoming.normalized()
        z = outgoing.normalized()
        if b and a.dot(z)>-.61:
            radius=min(b,.46*incoming.length,.46*outgoing.length)
            smooth.extend([p+a*radius,p+(a+z)*(radius*.293),p+z*radius])
        else:
            smooth.append(p)
    rr=max(r for _,r in profile)
    n=min(n,12 if m=='lacquer' else 6 if rr<.31 else 8 if rr<.43 else 12 if rr<.78 else n)
    circles = [[Vector(base)+Vector((r*cos(t*tau),v,-r*sin(t*tau))) for t in seq(n)]
               for v,r in smooth]
    # 保持一个对象，旋转时端盖与回转体同步。端盖由 B0 按平面投影。
    faces=c._grid(n,len(circles)-1)
    end=(n+1)*(len(circles)-1)
    faces.extend([tuple(reversed(range(n))),tuple(range(end,end+n))])
    obj=c.mesh('turning',[p for row in circles for p in row],faces,m,smooth=True)
    for f in obj.data.polygons[-2:]:
        f.use_smooth=False
    # 缝两端同法线，另为端盖保留轴向法线。
    normals=[v.normal.copy() for v in obj.data.vertices]
    for j in range(len(circles)):
        a=j*(n+1)
        normals[a]=normals[a+n]=(normals[a]+normals[a+n]).normalized()
    obj.data.normals_split_custom_set_from_vertices(normals)
    obj['cloth_grid']=[n,len(circles)-1]
    return obj


def disc(m, x, y, z, r, d, n=24):
    pos = (x,y,z)
    return rotate(turn(m,pos,[(-d/2,r),(d/2,r)],n),pi/2,RIGHT,pos)


def grid(m, rows, name, two_sided=False):
    """无硬折线的放样面。按实际弧长展开，避免沿曲线改变投影轴。"""
    cols, count = len(rows[0])-1, len(rows)-1
    obj = c.mesh(name, [p for row in rows for p in row], c._grid(cols,count),
                 m, smooth=True, double_sided=two_sided)
    obj['cloth_grid'] = [cols,count]
    return obj


def flute(m, pts, r, sides=4, closed=False, cap=False):
    """圆截面铸造件和线脚。平行移动标架，未封端用在插入榫眼的两端。
    独立露头加两段圆弧收口。闭环末行与首行共用同一条切线。
    """
    path = [Vector(p) for p in pts]
    if not isinstance(r,list):
        sides=min(sides,3 if r<=.045 else 4 if r<=.082 else 6)
    radii = r if isinstance(r,list) else [r]*len(path)
    seg = [(q-p).normalized() for p,q in zip(path,path[1:])]
    if closed:
        seg.append((path[0]-path[-1]).normalized())
        path.append(path[0])
        radii = radii+[radii[0]]
    tangents = [(seg[i-1]+seg[i%len(seg)]).normalized() for i in range(len(path))]
    if not closed:
        tangents[0], tangents[-1] = seg[0], seg[-1]
    if cap:
        for end,sgn in [(0,-1),(-1,1)]:
            p,t,a = path[end],tangents[end],radii[end]
            edge = min(.024,a*.96,seg_length(path,end)*.32)
            path[end] = p-sgn*t*edge
            for k in [pi/4,pi/2]:
                idx = len(path) if sgn==1 else 0
                path.insert(idx,p-sgn*t*edge*(1-sin(k)))
                radii.insert(idx,a-edge*(1-cos(k)))
                tangents.insert(idx,t)
    t0 = tangents[0]
    v = (UP if abs(t0.y)<.94 else FRONT).cross(t0).normalized()
    rings = []
    for p,t,a in zip(path,tangents,radii):
        v = (t0.rotation_difference(t) @ v).normalized()
        t0 = t
        w = t.cross(v)
        rings.append([p+a*(v*cos(tau*k)+w*sin(tau*k)) for k in seq(sides)])
    if closed:
        rings[-1] = rings[0]
    if cap:
        # 球头向圆心收拢，避免中心 UV 奇点。
        for end in [0,-1]:
            ctr = path[end]+tangents[end]*(.0003 if end==-1 else -.0003)
            rings.insert(0 if end==0 else len(rings),[ctr+(v-path[end])*.001 for v in rings[end]])
    shape = grid(m,rings,'reed')
    # 在 UV 接缝两侧使用同一个几何法线，细圆杆不会随转镜出现明暗断带。
    data=shape.data
    normals=[v.normal.copy() for v in data.vertices]
    for j in range(len(rings)):
        start=j*(sides+1)
        normals[start]=normals[start+sides]=(normals[start]+normals[start+sides]).normalized()
    if closed:
        last=(len(rings)-1)*(sides+1)
        for i in range(sides+1):
            normals[i]=normals[last+i]=(normals[i]+normals[last+i]).normalized()
    data.normals_split_custom_set_from_vertices(normals)
    if any(v.vector.length_squared<.995 for v in data.corner_normals):
        # 少数锐角上自定义切线空间有奇点。重取 Blender 计算的顶点法线。
        bpy.context.view_layer.objects.active=shape
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    return shape


def seg_length(path,i):
    return (path[i]-path[1 if i==0 else -2]).length


def rod(m, a, b, r=.032, cap=False):
    return flute(m,[a,b],r,6 if r>.053 else 4,cap=cap)


def loop(m, x,y,z, rx,ry,r=.03,n=16,axis=FRONT):
    v = UP if axis==FRONT else -FRONT
    return flute(m,[Vector((x,y,z))+RIGHT*(rx*cos(i*tau/n))+v*(ry*sin(i*tau/n))
                    for i in range(n)],r,closed=True)


def diamond(m,x,y,z,w,h,r):
    return flute(m,[(x-w,y,z),(x,y+h,z),(x+w,y,z),(x,y-h,z)],r,closed=True)


def arc(x,y,z,half,rise,point=False,n=6):
    if point:
        radius = (half**2+rise**2)/(2*half)
        theta = atan2(rise,radius-half)
        left = [(x-half+radius*(1-cos(t*theta)),y+radius*sin(t*theta),z) for t in seq(n)]
    else:
        left = [(x-half*cos(t*pi/2),y+rise*sin(t*pi/2),z) for t in seq(n)]
    return left+[(2*x-u,v,w) for u,v,w in left[-2::-1]]


def crest(m,x,y,z,r,h):
    # 球柄、束颈、莲瓣和尖端共用连续车削曲面。
    return turn(m,(x,y,z),[(0,r*.56),(.16*h,r*.72),(.24*h,r*.49),(.38*h,r*.5),
                          (.52*h,r*.93),(.64*h,r),(.76*h,r*.84),(h,.008)],8,0)


class Kit:
    def __init__(self,part,tier,city):
        self.part, self.t, self.city = part,tier,city
        self.lights, self.pivots = [], []
        self.stone = ['weatheredStone','stone','marble'][tier-1]
        self.metal = ['iron','bronze','brass'][tier-1]
        self.wood = ['wood','darkWood','cedarWood'][tier-1]

    def lamp(self,p,kind='window',strength=.45,color='#ffd498'):
        self.lights.append(dict(point=p,kind=kind,color=color,distance=4.5,
                                intensity=strength,pool=1.9))

    def pivot(self,part,p,axis,slots):
        self.pivots.append(dict(part=part,point=p,axis=axis,materials=slots))

    def make(self):
        builder = {
            'archBridge':self.bridge,'drawbridge':self.drawbridge,'torii':self.gate,
            'dome':self.dome,'spire':self.spire,'giantBell':self.bell,'sundial':self.dial,
            'roseWindow':self.rose,'clockFace':self.clock,'doorFrame':self.door,
            'balcony':self.balustrade,'railing':self.balustrade,'column':self.column,
            'arch':self.archway,'stoneArchway':self.archway,'vaultRib':self.vault,
            'redBrick':self.villa,'nagaya':self.nagaya,'chimney':self.chimney,
            'greenhouse':self.greenhouse,'gallery':self.gallery,'lift':self.lift,
            'spiralStair':self.spiral,'dormer':self.dormer,'windowBox':self.planter,
            'quayWall':self.quay,'ridgeCap':self.ridge,'quoin':self.quoin,
            'cornice':self.eave,'eave':self.eave
        }
        if self.part.endswith('Roof'):
            self.roof()
        elif self.part in ('glassWindow','paperWindow','stainedWindow'):
            self.window()
        elif self.part in ('straightStair','switchbackStair','stepRun','toriiSteps'):
            self.stairs()
        else:
            builder[self.part]()
        for obj in bpy.context.scene.objects:
            if obj.modifiers or obj.get('roundover'):
                for f in obj.data.polygons:
                    f.use_smooth = True
                mod = obj.modifiers.new('Weighted face area and angle','WEIGHTED_NORMAL')
                mod.mode,mod.weight,mod.keep_sharp = 'FACE_AREA_WITH_ANGLE',75,True

    def bridge(self):
        mist = self.city=='blackwell'
        stone = 'weatheredStone' if mist else self.stone
        edge = 'granite' if mist else 'stone'
        spring = -1.52 if mist else -1.83
        centers = [-2.48,0,2.48] if mist else [0]
        block('wetCobble' if mist else 'cobble',0,-.105,0,8,.21,2.54)
        for x in centers:
            width = 1.04 if mist else 3.24
            rise = (-spring-.51 if not x else -spring-.67)
            path = arc(x,spring,0,width,rise,n=5 if mist else 7)
            # 券肩实砌到底，开口沿边精确配合内弧。压顶与桥面交叠。
            edge_x=width+.128
            shoulder=[(x-edge_x,spring)]+[(u,v) for u,v,_ in path]
            shoulder.extend([(x+edge_x,spring),(x+edge_x,-.18),(x-edge_x,-.18)])
            relief(stone,shoulder,0,2.32,.033)
            if not mist and self.t==1:
                line(edge,path,.24,2.43,.036)
            if self.t>=2:
                slices = 9 if mist else 11
                for j in range(slices):
                    a,b = pi*(j+.018)/slices,pi*(j+.982)/slices
                    keystone = j==slices//2
                    thick = .32 if keystone else .215
                    def voussoir(t,k):
                        return (x+(width+k)*cos(t),spring+(rise+k)*sin(t))
                    poly = [voussoir(a,-.055),voussoir(b,-.055),
                            voussoir(b,thick),voussoir(a,thick)]
                    relief('marble' if keystone else edge,poly,0,2.565 if keystone else 2.452)
            for sign in BOTH:
                flute('basalt',[(a,b-.016,sign*1.11) for a,b,_ in path],.046)
        for sign in BOTH:
            x = sign*(3.76 if mist else 3.61)
            block(stone,x,-1.09,0,.48 if mist else .78,1.82,2.36,.035)
            block(edge,x,-1.91,0,.48 if mist else .78,.24,2.6,.03)
            if mist:
                block(stone,1.24*sign,-1.08,0,.42,1.83,2.4,.03)
                block(edge,1.24*sign,-1.87,0,.62,.32,2.6,.03)
        for s in BOTH:
            z = 1.15*s
            block(edge,0,-.12,z,8,.19,.3)
            block(stone,0,.074,z,8,.15,.22)
            block('iron',0,.862,z,7.94,.08,.126)
            posts = [-3.85,-1.24,1.24,3.85] if mist else [-3.85,0,3.85]
            for x in posts:
                block(stone,x,.48,z,.248,.85,.24)
                block(edge,x,.91,z,.3,.123,.3)
                if self.t>1:
                    block(edge,x,.234,z,.28,.19,.282)
                    crest(self.metal,x,.95,z,.072,.076)
                if mist:
                    diamond('brass',x,.598,z+s*.125,.088,.16,.018)
            for a,b in zip(posts,posts[1:]):
                count = 6 if mist else (6+2*self.t)
                length = (b-a)/count
                for j in range(1,count):
                    x = a+j*length
                    rod('iron',(x,.136,z),(x,.86,z),.031)
                if mist or self.t==3:
                    for j in range(count):
                        x = a+(j+.5)*length
                        diamond('iron',x,.486,z,length/2,.307,.022)
                        if mist:
                            loop('iron',x,.502,z,.105,.155,.019,10)
            if self.t>=2:
                rod(self.metal,(-3.86,.91,z),(3.86,.91,z),.03)

    def drawbridge(self):
        block('wood',0,-.12-.027*(self.t>1),0,7.4,.24-.054*(self.t>1),2.95)
        for s in BOTH:
            z = s*1.432
            block('basalt',-3.24,.355,z,.92,1.18,.936,.037)
            block(self.stone,-3.24,2.27,z,.7,2.91,.692,.04)
            block(self.stone,-3.24,3.84,z,.91,.3,.9)
            block('iron',-.08,.042,z,7.18,.11,.124)
            block('darkWood',0,-.234,z,7.34,.11,.19)
            for x in [-2.56,-.82,.94,2.7,3.54]:
                rod('iron',(x,0,z),(x,.83,z),.052)
            rod('darkWood',(-2.91,.814,z),(3.55,.814,z),.075)
            for i in range(1+self.t):
                y = 1.1+i*.996
                block(self.metal,-3.24,y,z,.75,.11,.74)
            for side in BOTH:
                disc('iron',-3.14,3.49,z+side*.36,.32,.128,16)
                disc('brass',-3.14,3.49,z+side*.435,.129,.065,12)
            for shift in range(self.t):
                cord = [(6.44*t-3.185,3.79*(1-t)+.18*t-.62*t*(1-t),
                         z+s*(.292-.068*shift)) for t in seq(12)]
                flute('iron',cord,.034)
            block('iron',3.225,.1,z+s*.133,.32,.32,.425)
        block('darkWood',-3.24,3.88,0,.5,.42,3.71,.035)
        if self.t>1:
            for i in range(11):
                block('cedarWood',-3.35+i*.67,-.032,0,.66,.064,2.74)
        if self.t==3:
            for s in BOTH:
                block('darkWood',-3.23,3.255,s*1.324,.16,.89,.17)
                rod('brass',(-3.23,2.76,1.26*s),(-3.23,3.75,.36*s),.082)
        self.pivot('leaf',[-3.26,0,0],[0,0,1],['wood','cedarWood'] if self.t>1 else ['wood'])

    def archway(self):
        big = self.part=='stoneArchway'
        gilded = self.city=='alden'
        stone = 'marble' if gilded else self.stone
        face = 'sandstone' if gilded else ('granite' if self.t<3 else 'stone')
        x,y,w,h,d = (2.4,3.02,.85,2.73,1.43) if big else (1.25,1.92,.38,1.448,.54)
        pointed = gilded or self.t>1
        arch = arc(0,y,0,x,h,pointed,9)
        line(stone,arch,w,d,.03)
        foot = 1.8 if big else .7
        for s in BOTH:
            block(stone,s*x,y/2,0,w,y+.016,d,.034)
            block(face,s*x,.07*y,0,foot,.14*y,foot)
            block(face,s*x,.98*y,0,w*1.38,.118*y,d*1.2)
            if big:
                for q in BOTH:
                    turn(face,(s*x,.407,q*.709),[(0,.19),(.16,.19),(.28,.13),
                                                  (2.13,.13),(2.273,.22),(2.448,.21)],10)
                block(face,2.96*s,1.412,0,.632,2.576,1.248)
                if self.t>1:
                    crest(stone,s*2.97,2.69,0,.303,1.216)
            if self.t==3 or gilded:
                for q in BOTH:
                    flute(self.metal,[(a,b,q*d*.505) for a,b,_ in arch],.038 if big else .023)
                    diamond(self.metal,s*x,y*.55,q*d*.513,w*.31,y*.257,.038 if big else .022)
        if self.t>=2:
            for side in BOTH:
                ring = [(a,b,side*d*.508) for a,b,_ in arc(0,y,0,x-w*.37,h-w*.38,pointed,8)]
                flute(face,ring,w*.112,8)
                if big:
                    for k in range(1,len(arch)-1,2):
                        p = Vector(arch[k])+FRONT*side*d*.51
                        tangent = Vector(arch[k+1])-Vector(arch[k-1])
                        o=block(face,*p,.32,w*1.02,.19)
                        rotate(o,atan2(tangent.y,tangent.x),FRONT,p)
        if big:
            relief(face,[(-.19,5.32),(.19,5.32),(.391,6.29),(-.391,6.29)],0,1.773)
            if gilded:
                for s in BOTH:
                    disc('brass',0,5.928,.883*s,.228,.06)
                    for side in BOTH:
                        u = side*1.267
                        crest('brass',u,5.02,s*.31,.117,.81)
        else:
            block(face,0,3.39,0,.31,.401,.677)

    def column(self):
        stone = self.stone
        block(stone,0,.089,0,.8,.178,.8,.033)
        turn(stone,(0,.14,0),[(0,.36),(.12,.365),(.19,.31),(.32,.291),
                              (.38,.233),(1.1,.247),(3.42,.19),(3.5,.22),
                              (3.55,.222),(3.762,.331),(3.891,.348)],16)
        block(stone,0,4.108,0,.8,.184,.8,.033)
        for y,r in [(.438,.294),(3.71,.252)]:
            loop(self.metal,0,y,0,r,r,.032,20,UP)
        if self.t>1:
            for i in range(10):
                a = i*tau/10
                flute(stone,[(r*cos(a),y,r*sin(a)) for r,y in
                             [(.232,.45),(.245,1.24),(.19,3.661)]],.031)
        if self.t==3:
            for s in BOTH:
                for q in BOTH:
                    loop('brass',s*.244,3.895,q*.284,.115,.11,.034,12)
                    diamond('brass',s*.244,3.903,q*.293,.059,.057,.022)

    def vault(self):
        for side in BOTH:
            for s in BOTH:
                x,z=side*2.194,s*2.194
                turn(self.stone,(x,0,z),[(0,.204),(.23,.202),(.28,.134),
                                         (2.683,.133),(2.872,.202),(3,.202)],10)
            for inner in [True,False]:
                path = arc(0,2.91,side*2.193,2.193,2.05,n=6)
                if inner:
                    path=[(z,y,x) for x,y,z in path]
                flute(self.stone,path,.137,6)
            pts = [(x,y,x*side) for x,y,_ in arc(0,2.94,0,2.193,2.09,n=6)]
            flute(self.stone,pts,.156,6)
            if self.t>=2:
                flute(self.metal,[(x,y-.154,z) for x,y,z in pts],.034)
            if self.t==3:
                for q in BOTH:
                    # 扇肋两端都收进柱头与中心锁石。
                    flute('marble',[(side*2.193*(1-v**1.62),2.945+2.066*sin(pi*v/2),
                                     q*2.193*(1-v)**1.34) for v in seq(8)],.078)
        turn(self.metal,(0,4.584,0),[(0,.05),(.138,.18),(.24,.21),(.31,.314),(.546,.266)],12)

    def spire(self):
        stone = self.stone
        cover = ('slate','tile','copperPatina')[self.t-1]
        block(stone,0,.138,0,2,.276,2)
        turn(stone,(0,0,0),[(.18,.88),(.396,.878),(.48,.771),(1.69,.772),
                              (1.85,.9),(2,.937)],12)
        turn(cover,(0,0,0),[(1.987,.982),(2.123,.962),(2.548,.71),
                             (3.885,.398),(5.579,.067),(5.642,.055)],8)
        for j in range(8):
            a = j*pi/4
            def polar(r,y):
                return (r*sin(a),y,r*cos(a))
            flute(self.metal,[polar(.962,2.106),polar(.725,2.54),polar(.402,3.88),
                              polar(.062,5.59)],.028)
            if j%2==0:
                pane = relief('stainedGlass',[(-.156,.686),(.156,.686),(.156,1.251),
                                             (0,1.568),(-.156,1.251)],.76,.079)
                rotate(pane,a,UP,(0,0,0))
                if self.t>=2:
                    frame=line(stone,[(-.202,.6,.771),(-.202,1.29,.771),(0,1.651,.771),
                                      (.202,1.29,.771),(.202,.6,.771)],.108,.156)
                    rotate(frame,a,UP,(0,0,0))
            elif self.t>=2:
                turn(stone,polar(1.054,.201),[(0,.178),(.263,.19),(.38,.13),
                                             (1.588,.137),(1.704,.186),(1.82,.169)],8)
                crest(cover,*polar(1.054,1.984),.184,1.049)
        if self.t==3:
            for y,r in [(2.553,.718),(3.886,.402)]:
                loop('brass',0,y,0,r,r,.031,8,UP)
            self.lamp([0,1.12,.913],strength=.28)
        crest(self.metal,0,5.512,0,.126,.488)

    def dome(self):
        # 环向、经向连续 UV；无封底，内侧也能看到发光穹壳及内肋。
        mine = self.city=='mornhall'
        ribs = 12 if mine else 4+2*self.t
        count = ribs*2
        def shell(u,v,dr=0):
            a = u*tau
            r = (5.89+dr)*cos(v*1.398)
            return (r*cos(a),.103+(3.793+dr)*sin(v*1.398),-r*sin(a))
        grid('daylight' if mine else ('slate','copperPatina','stainedGlass')[self.t-1],
             [[shell(u,v) for u in seq(count)] for v in seq(8)],'lantern',True)
        base = 'basalt' if mine else self.stone
        for i in range(ribs):
            flute(base,[shell(i/ribs,v,-.025) for v in seq(8)],.108,6)
            if self.t>1:
                flute(self.metal,[shell(i/ribs,v,.075) for v in seq(8)],.042)
            if mine:
                p = Vector(shell((i+.5)/ribs,0,-.312))
                # 矿晶悬齿，长度随钟圈变化，所有悬齿都在起拱线之上。
                turn('marble',p,[(0,.026),(.294,.232),(.47,.228),(.55+.157*(i%3),.081)],6,0)
                flute('copperPatina',[shell((i+u)/ribs,.115+.194*sin(pi*u),-.119)
                                      for u in seq(8)],.053)
        for v in ([0,.36,.689,1] if self.t>=2 else [0,1]):
            p = shell(0,v)
            loop(self.metal if v else base,0,p[1],0,p[0],p[0],.082 if v else .103,count,UP)
        turn('daylight' if mine else self.metal,(0,3.768,0),
             [(0,1.069),(.11,1.127),(.165,.79),(.232,.22)],24)

    def bell(self):
        for s in BOTH:
            for q in BOTH:
                x,z = 1.5*s,1.5*q
                block('basalt',x,.267,z,.589,.534,.589,.04)
                block('darkWood',x,2.2,z,.367,3.63,.367,.035)
                for y in [.644,3.533]:
                    block('basalt',x,y,z,.405,.134,.405)
                rod('darkWood',(x,2.9,z),(x*.297,4,z),.115)
            block('cedarWood',0,4.06,1.51*s,3.6,.434,.444)
            block('darkWood',s*1.514,4.08,0,.534,.44,3.6)
        block('cedarWood',0,4.09,0,.441,.42,3.6)
        # 实际空心的钟口，内壁延伸到钟肩。由内向外再向上翻唇。
        turn('bronze',(0,0,0),[(3.293,.544),(3.106,.59),(2.105,.78),(1.34,1.033),
                               (1.078,1.228),(1.068,1.301),(1.183,1.346),(1.261,1.232),
                               (1.407,1.11),(2.1,.92),(3.12,.732),(3.328,.621),
                               (3.47,.39),(3.499,.191)],32,.032)
        for y,r in [(1.283,1.219),(1.408,1.104),(2.882,.781),(3.103,.735)]:
            loop('brass',0,y,0,r,r,.042,24,UP)
        for i in range(16):
            angle=i*pi/8
            pts=[]
            for t in seq(6):
                a = angle+t*pi/8
                y = 2.79-.413*sin(pi*t)
                r = .927-(y-2.1)*.186
                pts.append((r*sin(a),y,r*cos(a)))
            flute('brass',pts,.026)
        loop('bronze',0,3.728,0,.27,.303,.094,20)
        turn('iron',(0,.646,0),[(0,.066),(.104,.187),(.241,.233),(.392,.21),
                                (.54,.082),(2.721,.065)],16)
        self.pivot('clapper',[0,3.322,0],[1,0,0],['iron'])
        self.pivot('bell',[0,3.88,0],[1,0,0],['bronze','brass'])

    def dial(self):
        turn('weatheredStone',(0,0,0),[(0,2.4),(.187,2.4),(.322,2.262),(.366,2.148),
                                        (.485,2.047),(.686,2.07)],24,.035)
        turn('marble',(0,.605,0),[(0,2.136),(.13,2.224),(.216,2.181)],32)
        for r in [.392,1.264,1.917,2.078]:
            loop('bronze',0,.826,0,r,r,.033,32,UP)
        for j in range(48):
            a=tau*j/48
            r=1.287 if j%4==0 else 1.737
            rod('brass',(r*cos(a),.831,r*sin(a)),(1.917*cos(a),.831,1.917*sin(a)),
                .041 if j%4==0 else .024)
        gnomon=relief('bronze',[(-.515,.816),(1.487,.816),(-.295,2.109)],0,.125)
        rotate(gnomon,pi/2,UP,(0,0,0))
        rod('gold',(0,2.08,.275),(0,.833,-1.474),.041)

    def clock(self):
        disc('marble',0,0,-.053,1.078,.094,40)
        loop('bronze',0,0,-.01,1.03,1.03,.07,48)
        loop('brass',0,0,.004,.939,.939,.023,40)
        loop('brass',0,0,.002,.625,.625,.024,40)
        for i in range(60):
            a=tau*i/60
            if i%5:
                rod('bronze',(.85*cos(a),.85*sin(a),.006),(.918*cos(a),.918*sin(a),.006),.017)
            else:
                p=(.789*cos(a),.789*sin(a),.009)
                mark = block('basalt',*p,.215,.088 if i%15==0 else .063,.052)
                rotate(mark,a,FRONT,p)
        for a,r,w,m,z in [(pi*.804,.568,.068,'iron',.049),(pi*.254,.85,.036,'copper',.073)]:
            hand = relief(m,[(-.164,-w),(r*.75,-w),(r,0),(r*.75,w),(-.164,w)],z,.036)
            rotate(hand,a,FRONT,(0,0,0))
            self.pivot('hour' if m=='iron' else 'minute',[0,0,z],[0,0,1],[m])
        disc('gold',0,0,.062,.106,.076,12)

    def rose(self):
        disc('stainedGlass',0,0,-.062,.967,.08,24)
        loop(self.stone,0,0,.007,.906,.906,.094,28)
        loop(self.metal,0,0,.036,.801,.801,.033,24)
        loop(self.stone,0,0,.023,.167,.167,.046,24)
        for i in range(12):
            a=i*pi/6
            # 一圈柳叶瓣绕花心旋转，瓣尖压入内圈。玻璃保留在金属线后。
            petal=loop(self.metal,.49,0,.031,.294,.126,.031,8)
            rotate(petal,a,FRONT,(0,0,0))
            if self.t>=2:
                a+=pi/12
                rod(self.stone,(.151*cos(a),.151*sin(a),.019),
                    (.86*cos(a),.86*sin(a),.019),.021)
            if self.t==3:
                loop('brass',.68*cos(a),.68*sin(a),.045,.078,.078,.018,8)
        self.lamp([0,0,.26],strength=.39,color='#ffe2bc')

    def window(self):
        paper = self.part=='paperWindow'
        stained = self.part=='stainedWindow'
        mist = self.city=='blackwell'
        width,height,d = (1.9,1.6,.2) if paper else (1.6,3,.2) if stained else (1.5,1.9,.3)
        half = width/2-.124
        mat = self.wood if paper else self.stone
        core = 'paper' if paper else 'stainedGlass' if stained else 'glass'
        z = d*.221
        spring = 1.87 if stained else 1.014 if mist else height-.104
        for s in BOTH:
            block(mat,s*half,spring/2,0,.144,spring,d*.755)
        block(mat,0,.081,0,width,.162,d)
        if stained or mist:
            rise=height-spring-.109
            top = arc(0,spring,0,half,rise,True)
            line(mat,top,.151,d*.779)
            shape=[(-half,.091)]+[(x,y) for x,y,_ in top]+[(half,.091)]
            relief(core,shape,-d*.085,.052)
            if mist:
                relief('light',shape,-.096,.059)
            for s in BOTH:
                pts=arc(s*half*.478,spring-.097,z,half*.439,rise*.506,True)
                flute('iron',pts,.037)
                rod('iron',(s*half*.236,.135,z),(s*half*.236,spring-.095,z),.021)
            rod('iron',(0,.155,z),(0,spring+rise*.256,z),.041)
            loop(self.metal,0,spring+rise*.513,z,rise*.218,rise*.218,.036,16)
            if self.t>1:
                for t in [.414,.92]:
                    rod('iron',(-half,spring*t,z),(half,spring*t,z),.036)
                rod(self.metal,(0,spring+rise*.31,z),(0,spring+rise*.887,z),.019)
            if self.t==3 or mist:
                for s in BOTH:
                    diamond(self.metal,s*half*.50,spring*.682,z+.012,.097,.183,.019)
        else:
            block(mat,0,height-.079,0,width-.04,.158,.736*d)
            block(core,0,height*.5,-.035,half*2,height-.18,.056)
            if not paper:
                block('light',0,height*.49,-.094,half*1.927,height-.26,.045)
            nx,ny = ((3+self.t,2+self.t) if paper else (2 if self.t==1 else 3,self.t+1))
            for i in range(1,nx):
                x=half*(2*i/nx-1)
                if paper:
                    block(mat,x,height/2,z,.052,height-.21,.061)
                else:
                    rod(self.wood,(x,.121,z),(x,height-.103,z),.036)
            for j in range(1,ny):
                y=.114+(height-.228)*j/ny
                if paper:
                    block(mat,0,y,z-.014,2*half,.049,.061)
                else:
                    rod(self.wood,(-half,y,z),(half,y,z),.037)
            if self.t>=2:
                block(mat,0,.185,z,2*half,.091,d*.53)
            if self.t==3:
                for i in range(nx):
                    diamond(self.metal,(i*2+1-nx)*half/nx,height-.292,z+.012,.102,.147,.017)
        self.lamp([0,height*.493,d*.58],'paper' if paper else 'window',.46 if not paper else .31,
                  '#ffe1ac' if not stained else '#ffcab2')

    def door(self):
        for s in BOTH:
            block(self.stone,.774*s,1.238,0,.221,2.476,.267)
            block(self.stone,.765*s,.166,0,.268,.332,.295)
            block(self.wood,.339*s,1.183,-.063,.667,2.361,.128)
            for y in ([.483,1.872] if self.t==1 else [.399,1.137,1.98]):
                block('iron',s*.512,y,.018,.343,.081,.055)
            if self.t>=2:
                for y in [.61,1.731]:
                    block('wood',.333*s,y,.016,.457,.799,.061)
            loop('brass',s*.158,1.096,.096,.078,.092,.023,12)
            disc('bronze',s*.158,1.179,.067,.058,.126,10)
            if self.t==3:
                diamond('brass',s*.333,1.714,.051,.137,.271,.022)
        block(self.stone,0,2.481,0,1.8,.238,.3)
        if self.t>=2:
            block(self.metal,0,2.358,.024,1.577,.065,.234)
            relief(self.stone,[(-.086,2.302),(.086,2.302),(.137,2.591),(-.137,2.591)],.089,.137)

    def dormer(self, x=0, y=0, z=0):
        shape=[(x+a,y+b) for a,b in [(-.553,0),(.553,0),(.553,.766),(0,1.132),(-.553,.766)]]
        relief('darkWood',shape,z,.984)
        line('slate',[(x-.697,y+.722,z),(x,y+1.227,z),(x+.697,y+.722,z)],.153,1.242)
        line('copperPatina',[(x-.697,y+.715,z+.621),(x,y+1.217,z+.621),(x+.697,y+.715,z+.621)],.085,.083)
        block('weatheredStone',x,y+.081,z+.511,1.243,.162,.264)
        block('light',x,y+.485,z+.498,.804,.589,.043)
        block('glass',x,y+.485,z+.536,.804,.589,.034)
        rod('iron',(x,y+.144,z+.562),(x,y+.828,z+.562),.041)
        rod('iron',(x-.431,y+.532,z+.562),(x+.431,y+.532,z+.562),.031)
        self.lamp([x,y+.51,z+.719],strength=.32)

    def roof(self):
        gable = self.part=='pitchedRoof'
        pagoda = self.part=='pagodaRoof'
        japan = self.city=='yoimi'
        ornate = self.city=='blackwell'
        w,h,d = (3,1.8,2.2) if gable else (2.7,1.6,2.2) if pagoda else (3,2.2,2.5)
        ridge = w-.071 if gable else 1.311 if pagoda else .929
        skin = ('slate' if ornate else 'copperPatina' if japan and pagoda else
                'slate' if japan else 'tile' if pagoda or gable else 'copperPatina' if self.t==3 else 'slate')
        timber = 'lacquer' if pagoda else 'darkWood'
        metal = 'iron' if ornate else 'copperPatina' if japan else self.metal
        lift = .432 if japan else .281 if pagoda else 0
        peak = h-(.29 if ornate else .214 if lift or self.t==3 else .153)
        pitch = 1.53 if lift else 1.03
        def elevation(u,v):
            return .21+(peak-.21)*v**pitch+lift*(1-v)**2*u**4
        for side in range(2 if gable else 4):
            sign = (-1)**side
            end = side>=2
            n = (9 if end else 13)+self.t*2
            def point(u,v):
                # 端面和主坡共用四角脊线函数。上沿略收，拼缝由正脊封闭。
                if end:
                    return (sign*((w-.076)*(1-v)+ridge*v),elevation(u,v),-sign*u*(d-.078)*(1-v*.999))
                return (sign*u*((w-.076)*(1-v)+ridge*v),elevation(u,v),sign*(d-.078)*(1-v))
            rows = 4 if lift else 2
            rings = []
            # 顺水瓦垄连续起伏，压入檐线。末端收至脊杆下，瓦楞不跨相邻坡。
            for v in seq(rows):
                ring = []
                for i in range(3*n+1):
                    p = Vector(point(2*i/(3*n)-1,v))
                    p.y += (1-v*(1 if end else .72))*(.054 if lift else .024)*(i%3==0)
                    ring.append(p)
                rings.append(ring)
            skin_obj=grid(skin,rings,'pantiles',True)
            skin_obj['tile_axis']=(-3 if end else 1)*sign
            rim = [point(2*t-1,0) for t in seq(8 if lift else 1)]
            if lift:
                # 翼角下的阴面从台口收向平梁。四周共用同一缩尺，角上不留豁口。
                grid(timber,[[(x*scale,y-.123 if scale==1 else .073,z*scale) for x,y,z in rim]
                             for scale in [1,.82]],'soffit',True)
            for dy,r,m in [(.11,.078,timber),(.014,.054,skin)]:
                flute(m,[(x,y-dy,z) for x,y,z in rim],r,8)
            if not gable and not end:
                for s in BOTH:
                    path=[Vector(point(s,v))+UP*(.019+.018*v) for v in seq(rows)]
                    flute(skin,path,.079,8)
                    if self.t>1:
                        flute(metal,[p+UP*.069 for p in path],.026)
            if self.t==3 or japan:
                for i in range(1,n,3):
                    # 椽头沿檐线单独落位。
                    a = Vector(point(i*2/n-1,0))
                    b = Vector(point(i*2/n-1,.10))
                    rod(timber,a-UP*.151,b-UP*.092,.049)
        if gable:
            for s in BOTH:
                o=relief(timber,[(-d+.167,.091),(d-.167,.091),(d-.167,.173),
                                 (0,peak-.017),(-d+.167,.173)],s*(w-.262),.187)
                rotate(o,pi/2,UP,(0,0,0))
                a=(s*(w-.081),peak,0)
                for q in BOTH:
                    rod(metal,a,(a[0],.193,q*(d-.048)),.073)
                if self.t>1:
                    for q in BOTH:
                        rod(self.wood,(s*2.838,.138,0),(s*2.838,peak*.524,q*1.04),.071)
        if lift:
            block(timber,0,.058,0,(2*w-.152)*.82,.116,(2*d-.156)*.82)
        else:
            block(timber,0,.07,0,2*w-.184,.14,2*d-.169)
        rod(skin,(-ridge-.032,peak+.051,0),(ridge+.032,peak+.051,0),.101,True)
        if ornate:
            self.dormer(0,.379,1.307)
            rod('iron',(-2.954,1.673,0),(2.954,1.673,0),.035)
            for i in range(-5,6):
                x=i*.55
                crest('iron',x,1.602,0,.062,.212)
                if i<5:
                    loop('iron',x+.275,1.675,0,.247,.068,.02,8)
        elif self.t==3 or lift:
            for s in BOTH:
                path=[(s*(ridge-.296+.362*t),peak+.077+.097*t*t,0) for t in seq(6)]
                flute(metal,path,.059,8,cap=True)
        if japan:
            for s in BOTH:
                for q in BOTH:
                    crest('brass',s*(w-.082),.62,q*(d-.077),.08,.197)

    def gate(self):
        special = self.city=='yoimi'
        tilt = .165 if special else .075
        for sign in BOTH:
            x=sign*1.32
            turn('granite',(x,0,0),[(0,.5),(.138,.5),(.236,.369),(.358,.309)],16,.035)
            post=turn('lacquer',(x,.307,0),[(0,.223),(1.16,.205),(3.178,.156)],16)
            rotate(post,sign*tilt/3.18,FRONT,(x,.307,0))
            turn('darkWood',(x,.292,0),[(0,.239),(.378,.239),(.413,.251),(.46,.239)],16)
            turn('darkWood',(x-sign*tilt,3.207,0),[(0,.194),(.143,.283),(.23,.273)],12)
            if self.t>1:
                loop('brass',x,.677,0,.234,.234,.022,16,UP)
                block('darkWood',sign*1.49,2.794,0,.071,.27,.217)
        block('lacquer',0,2.781,0,3.568,.168,.178)
        block('lacquer',0,3.093,0,.302,.551,.171)
        for m,y,w,d,r in [('lacquer',3.401,.141,.324,1.894),
                          ('darkWood',3.585,.251,.537,1.973)]:
            rise = .268 if special else .123+.052*self.t
            line(m,[(r*u,y+rise*abs(u)**3.25,0) for u in (t*2-1 for t in seq(8))],w,d,.032)
        if self.t>=2:
            block('brass',0,3.059,.124,.433,.599,.104)
            block('darkWood',0,3.059,.186,.333,.498,.066)
            diamond('brass',0,3.059,.221,.087,.186,.019)
        if self.t==3 or special:
            flute('bamboo',[(1.27*u,2.423+.299*u*u,.065) for u in (t*2-1 for t in seq(16))],.043)
            if special:
                for s in BOTH:
                    disc('brass',s*1.226,2.8,.227,.072,.094,10)
                flute('copperPatina',[(u*1.941,3.704+.267*abs(u)**3.25,0)
                                      for u in (2*t-1 for t in seq(12))],.039)
            for x in [-.741,0,.741]:
                y=2.425+.186*x*x
                line('paper',[(x,y,.057),(x-.036,y-.14,.057),(x+.046,y-.169,.057),
                              (x-.03,y-.322,.057)],.077,.047)

    def balustrade(self):
        balcony = self.part=='balcony'
        mist = self.city=='blackwell'
        width = 3.2 if balcony else 4
        z = .547 if balcony else 0
        top = 1.1 if balcony else 1
        rail = 'iron' if mist or self.t<3 else 'bronze'
        block(self.stone,0,.087,0,width,.174,1.3 if balcony else .2)
        block(rail,0,top-.061,z,width,.09,.119)
        x = width/2-.111
        for s in BOTH:
            block(self.stone if not mist else rail,s*x,top*.5,z,.164,top-.05,.176)
            if balcony:
                block(rail,s*x,top-.063,0,.125,.093,1.242)
                for u in [-.573,-.191,.184]:
                    rod(rail,(x*s,.164,u),(x*s,top-.076,u),.038)
            if self.t>1:
                turn(self.metal,(x*s,top-.105,z),[(0,.097),(.089,.099),(.115,.071)],8)
        n = 7 if mist else 5+2*self.t
        for i in range(1,n):
            a = x*(2*i/n-1)
            rod(rail,(a,.161,z),(a,top-.045,z),.036)
        if self.t>1:
            for j in range(n):
                a = x*((2*j+1)/n-1)
                if mist:
                    for s in BOTH:
                        spiral=[]
                        for t in seq(12):
                            r=.167*(1-.76*t)
                            spiral.append((a+s*(.09+r*sin(2.7*pi*t)*.798),
                                           .699-.351*(1-t)**4-r*cos(2.7*pi*t),z))
                        flute(rail,spiral,.025)
                    loop('brass',a,.403,z,.091,.135,.022,10)
                else:
                    diamond(rail,a,top*.555,z,x/n,.313,.023)
        if self.t==3 or mist:
            rod(self.metal,(-x,top-.012,z),(x,top-.012,z),.026)
            rod(rail,(-x,.317,z),(x,.317,z),.023)

    def stairs(self):
        # 直梯 12，双跑 7+7，石阶 10。起步端为 -Z。最高踏面就是包围盒上界。
        two = self.part=='switchbackStair'
        outer = self.part in ('stepRun','toriiSteps')
        n,w,h,d = ((7,1.619,1.8,3.1) if two else
                   (10,4 if self.part=='toriiSteps' else 1,1.5,3) if outer else
                   (12,2.2,3,3.8))
        mat = 'granite' if outer else self.stone
        tread = 'weatheredStone' if outer else self.wood
        curb = .18 if self.part=='toriiSteps' else 0
        for f in range(2 if two else 1):
            x = (.849 if f else -.849) if two else 0
            start = -2.1 if two else -d/2
            for j in range(n):
                y = (j+1)*h/n
                z = start+(n-j-.5 if f else j+.5)*d/n
                block(mat,x,f*h+y*.5,z,w-2*curb,y,d/n,.026,top=tread if self.t>=2 else None)
            if self.t>1 and not outer:
                for sign in BOTH:
                    u=x+sign*(w*.5-.092)
                    tmax=1-(.762 if not two or f else .17)/h
                    path=[]
                    for j in range(4):
                        t=.04+(tmax-.04)*j/3
                        pos=start+(1-t if f else t)*d
                        tip=(u,(f+t)*h+.679,pos)
                        rod(self.metal,(u,(f+t)*h,pos),tip,.043)
                        path.append(tip)
                    flute(tread,path,.056,cap=True)
            if curb:
                # 独立侧石托住整条漆缘，末级收平，最高点仍为 1.50 m。
                for sign in BOTH:
                    u = sign*(w-curb)/2
                    def side(material, profile, width, bevel):
                        obj=relief(material,[(-z,y) for z,y in profile],u,width,bevel)
                        rotate(obj,pi/2,UP,(0,0,0))
                    seam=[(start,.08),(1.1,1.38),(d/2,1.38)]
                    side(mat,[(start,0),(d/2,0)]+seam[::-1],curb,.012)
                    side('lacquer',seam+[(d/2,h),(1.1,h),(start,.20)],curb,.015)
                    for j in (0,3,6):
                        v=start+(j+.5)*d/n
                        y=.20+(v-start)*h/d
                        side('basalt',[(v+a,y+a*h/d+b) for a,b in
                             [(-.09,0),(.09,0),(.09,.055),(-.09,.055)]],curb,.012)
            elif self.t==3:
                for sign in BOTH:
                    u = x+sign*(w/2-.09)
                    a,b = (start+d,start) if f else (start,start+d)
                    path=[(u,f*h+.232,a+(b-a)*.01),(u,f*h+h-.114,b-(b-a)*.11),(u,f*h+h-.056,b-(b-a)*.01)]
                    flute(self.metal,path,.041,6,cap=True)
        if two:
            block(mat,0,1.674,1.55,3.4,.252,1.1)
            block(mat,.85,.852,-1.938,1.594,1.704,.252)
            for s in BOTH:
                block(self.wood,.849+s*.694,1.685,-.498,.192,.272,3.194)
                turn(mat,(s*1.362,0,1.632),[(0,.216),(.205,.204),(.297,.145),
                                          (1.385,.145),(1.55,.207)],10)

    def spiral(self):
        turn('iron',(0,0,0),[(0,.296),(.127,.296),(.243,.184),
                              (4.023,.164),(4.073,.211),(4.2,.215)],16)
        for i in range(16):
            a = i*tau/16
            y = (i+1)*4.2/16
            # 从 +X 起步，朝 +Z 旋转。楔形向内收分，外端保留弧线。
            def wedge(r,t):
                return (r*cos(a+t),-r*sin(a+t))
            outline=[wedge(.131,-.192),wedge(1.478,-.192),wedge(1.5,0),
                     wedge(1.478,.192),wedge(.131,.192)]
            obj=relief(self.wood,outline,y-.062,.124)
            rotate(obj,-pi/2,RIGHT,(0,0,0))
            if self.t>=2:
                rod('iron',(.161*cos(a),y-.209,.161*sin(a)),
                    (1.336*cos(a),y-.119,1.336*sin(a)),.046)
            if self.t==3:
                flute('brass',[(1.464*cos(a+t),y-.032,1.464*sin(a+t)) for t in [-.17,0,.17]],.028)

        # 扶手在上平台前三步收头，避免穿到上层可走面以上。
        rail=[]
        for j in range(13):
            a=j*pi/8
            x,z=1.397*cos(a),1.397*sin(a)
            y=(j+1)*4.2/16
            rail.append((x,y+.717,z))
            rod('iron',(x,y-.086,z),rail[-1],.039)
        flute(self.metal,rail,.058,cap=True)

    def villa(self):
        # 两层实墙街屋。宵见的大正洋馆用拱窗、白石腰线、铜绿山花与雨棚。
        japan = self.city=='yoimi'
        edge='marble' if japan else self.stone
        block('brick',0,2.751,0,5.689,5.414,3.56,.04)
        block('granite',0,.196,0,5.892,.392,3.739,.035)
        block(edge,0,2.711,0,5.855,.191,3.719)
        block(edge,0,5.414,0,5.907,.25,3.822,.03)
        # 收腰的四坡复折顶，屋脊线、泛水与檐下托木分别受光。
        metal='copperPatina' if japan else 'slate'
        block(metal,0,5.546,0,6,.125,4)
        block(metal,0,5.909,0,5.148,.182,3.071)
        for sign in BOTH:
            for end in [0,1]:
                def roofpoint(t,v):
                    x,z=(sign*(2.96-.418*v),-t*sign*(1.966-.446*v)) if end else (
                        sign*t*(2.96-.418*v),sign*(1.966-.446*v))
                    return (x,5.564+v*.391,z)
                grid(metal,[[roofpoint(t,v) for t in [-1,1]] for v in [0,1]],'mansard',True)
                rod('bronze',roofpoint(-1,0),roofpoint(-1,1),.044)
                if self.t>1:
                    for i in range(-3,4):
                        rod('bronze',roofpoint(i*.267,0),roofpoint(i*.267,1),.023)
            if japan or self.t==3:
                block('brick',sign*1.953,5.962,-.867,.313,.287,.39)
                block(edge,sign*1.953,6.104,-.867,.398,.095,.449)
                block('soot',sign*1.953,6.147,-.867,.261,.033,.289)
        for i in [-1,0,1]:
            x=i*1.758
            for j in range(2):
                y=.697+j*2.513
                if i==0 and not j:
                    block('darkWood',0,1.235,1.834,1.265,2.46,.185)
                    block('bronze',0,1.208,1.941,.056,2.344,.067)
                    for s in BOTH:
                        block(edge,.663*s,1.204,1.849,.118,2.398,.165)
                        rod('brass',(.112*s,.867,1.94),(.112*s,1.357,1.94),.032)
                    block('paper',0,2.129,1.936,1.153,.362,.036)
                    block('darkWood',0,1.946,1.951,1.246,.058,.069)
                    block(edge,0,.115,1.861,1.507,.23,.278)
                    continue
                if japan:
                    p=arc(x,y+1.019,1.858,.486,.472,n=4)
                    relief('paper',[(x-.486,y)]+[(u,v) for u,v,_ in p]+[(x+.486,y)],1.798,.075)
                    flute(edge,[(x-.486,y,1.858)]+p+[(x+.486,y,1.858)],.076,8)
                    rod('darkWood',(x-.486,y+1.018,1.837),(x+.486,y+1.018,1.837),.044)
                else:
                    block('glass' if i*j else 'paper',x,y+.77,1.806,.996,1.539,.092)
                    if self.t>=2:
                        block(edge,x,y+1.546,1.847,1.178,.152,.182)
                rod('darkWood',(x,y,1.855),(x,y+1.5,1.855),.048)
                block(edge,x,y,1.841,1.14,.105,.243)
        if japan:
            relief('copperPatina',[(-1.116,5.228),(1.116,5.228),(1.116,5.302),
                                   (0,5.994),(-1.116,5.302)],1.901,.198)
            line(edge,[(-1.236,5.23,1.982),(0,5.971,1.982),(1.236,5.23,1.982)],.092,.092)
            disc('brass',0,5.476,2.004,.168,.051,12)
            block('copperPatina',0,2.469,1.86,1.763,.136,.369)
            for s in BOTH:
                for j in [-1,1]:
                    rod('bronze',(1.74*s+j*.42,.708,1.916),(1.74*s+j*.42,2.014,1.916),.022)
        if self.t>=2:
            for s in BOTH:
                block(edge,2.741*s,2.889,1.782,.224,5.067,.187)
                for j in [1.52,4.079]:
                    block('glass',s*2.861,j,0,.079,1.582,1.292)
                    rod('darkWood',(s*2.918,j-.791,0),(s*2.918,j+.791,0),.055)
        if self.t==3:
            for s in BOTH:
                for j in [1.895,4.389]:
                    rod('darkWood',(s*2.918,j,-.646),(s*2.918,j,.646),.051)
                crest('brass',2.728*s,2.769,1.876,.083,.39)
        self.lamp([0,3.91,2.081],strength=.55)

    def nagaya(self):
        block('plaster',0,1.151,0,5.71,2.296,2.562,.034)
        block('stone',0,.168,0,5.858,.336,2.742)
        block('darkWood',0,.568,1.306,5.773,.438,.109)
        for i in [-1,1]:
            x = i*1.712
            block('paper',x,1.442,1.318,1.924,1.364,.08)
            for j in range(1,3+self.t):
                a=x-.967+j*1.934/(3+self.t)
                rod(self.wood,(a,.739,1.371),(a,2.171,1.371),.04)
            if self.t>1:
                block('cedarWood',x,1.574,1.358,1.957,.079,.136)
                block('darkWood',2.867*i,1.314,0,.091,1.992,1.934)
            for a in [.684,2.757]:
                block('darkWood',i*a,1.29,1.357,.13,2.068,.127)
        block('darkWood',0,1.109,1.355,1.264,2.207,.154)
        block('cedarWood',0,1.125,1.435,.082,2.109,.069)
        block('cedarWood',0,2.163,1.341,5.722,.153,.189)
        if self.t==3:
            for i in range(-2,3):
                block('velvet',i*.279,1.978,1.46,.268,.47,.056)
        # 厚实三角山墙、半圆滴水瓦与出挑正脊。
        gable=[(1.43*t,2.249+.748*(1-abs(t))**1.4) for t in (u*2-1 for u in seq(6))]
        panel=relief('darkWood',gable,0,5.776)
        rotate(panel,pi/2,UP,(0,0,0))
        for sign in BOTH:
            grid('slate', [[(sign*(t-0.5)*6,2.323+.767*v**1.4+.052*(j%3==0),
                            sign*1.5*(1-v)) for j,t in enumerate(seq(48))]
                          for v in seq(3)],'nagaya tiles',True)
            flute('slate',[(2.916*sign,y+.048,x) for x,y in gable],.075)
            rod('darkWood',(-2.951,2.303,sign*1.431),(2.951,2.303,sign*1.431),.083,True)
        rod('slate',(-3,3.112,0),(3,3.112,0),.088,True)
        self.lamp([-1.686,1.456,1.544],'paper',.356)

    def gallery(self):
        block(self.wood,0,.114,0,6,.228,2,.028)
        for s in BOTH:
            z=s*.838
            block(self.wood,0,2.688,z,5.931,.193,.186)
            for x in [-2.833,0,2.833]:
                block(self.wood,x,1.416,z,.178,2.636,.177)
                block(self.stone,x,.385,z,.272,.352,.273)
                if self.t>1:
                    for q in ([-1,1] if x==0 else [-1 if x>0 else 1]):
                        rod(self.wood,(x,2.14,z),(x+.534*q,2.644,z),.076)
            if self.t==3:
                for i in range(10):
                    diamond('brass',.545*(i-4.5),2.412,z,.271,.178,.028)
        block('cedarWood',0,2.771,0,6,.14,2)
        block('tile',0,2.918,0,6,.164,2)
        block(self.wood,0,1.059,-.831,5.66,.101,.161)
        for i in range(12):
            u=.455*(i-5.5)
            rod(self.wood,(u,.199,-.83),(u,1.08,-.83),.047)

    def greenhouse(self):
        block('herringbone',0,.083,0,5.944,.166,3.965)
        for sign in BOTH:
            block(self.stone,0,.328,sign*1.901,5.949,.427,.191)
            block('glass',0,1.325,sign*1.905,5.773,1.652,.075)
            block('glass',2.898*sign,1.098,0,.087,1.953,3.843)
        n=4+self.t*2
        def canopy(x,rad=1.88):
            return [(x,2.096+1.825*sin(pi*t),rad*cos(pi*t)) for t in seq(12)]
        grid('glass',[canopy(x) for x in [2.889,-2.889]],'glass roof',True)
        for s in BOTH:
            fan = relief('glass',[(z,y) for _,y,z in canopy(0)],s*2.887,.079)
            rotate(fan,pi/2,UP,(0,0,0))
        for j in range(n+1):
            x=5.812*(j/n-.5)
            path=[(x,.399,1.911)]+canopy(x,1.911)+[(x,.399,-1.911)]
            flute('iron',path,.063)
        for j in range(0,13,3 if self.t<3 else 2):
            _,y,z=canopy(0,1.911)[j]
            rod(self.metal,(-2.933,y,z),(2.933,y,z),.064)
        if self.t>=2:
            for s in BOTH:
                x=2.935*s
                rod('iron',(x,2.089,-1.905),(x,2.089,1.905),.071)
                for z in [-.641,.641]:
                    rod('iron',(x,.132,z),(x,3.802,z),.071)
            loop('brass',0,3.971,0,.24,.2,.027,16,UP)

    def lift(self):
        for s in BOTH:
            for q in BOTH:
                x,z=s*1.386,q*1.386
                block('iron',x,4,z,.167,8,.167)
                block('basalt',x,.367,z,.228,.734,.228)
                for i in range(4):
                    if q<0:
                        rod('iron',(x,i*1.94+.12,z),(-x,i*1.94+2.06,z),.06)
                    rod('iron',(x,i*1.94+.12,z),(x,i*1.94+2.06,-z),.059)
            disc('copper' if self.t==2 else self.metal,s*.664,7.33,0,.419,.168,16)
            rod('iron',(s*1.051,2.729,0),(s*1.051,7.338,0),.047)
            rod('iron',(s*.273,.211,0),(s*.273,7.338,0),.04)
            for z in [-1.119,1.119]:
                rod('bronze',(1.106*s,.197,z),(1.106*s,2.822,z),.074)
            if self.t>=2:
                for y in [1.999,3.938,5.875]:
                    rod('copper' if self.t==2 else self.metal,(s*1.388,y,-1.388),(s*1.388,y,1.388),.089)
        block('basalt',0,7.899,0,3,.202,3)
        block('cedarWood',0,.112,0,2.524,.224,2.524)
        block('bronze',0,2.792,0,2.469,.194,2.469)
        if self.t==3:
            for i in range(9):
                x=(i-4)*.259
                rod('bronze',(x,.183,-1.126),(x,2.812,-1.126),.043)
            block('light',0,2.665,0,.843,.115,.567)
            self.lamp([0,2.457,0],'lamp',.831)
        self.pivot('cage',[0,.224,0],[0,1,0],['cedarWood','bronze']+(['light'] if self.t==3 else []))

    def chimney(self):
        block('weatheredStone',0,.487,0,1.8,.974,1.8,.037)
        turn('brick',(0,0,0),[(.882,.852),(1.185,.837),(5.791,.493),(6.882,.527)],16)
        for y,r in [(.981,.856),(1.271,.84),(3.588,.668),(5.637,.537),(6.112,.543)]:
            turn('iron',(0,y,0),[(-.061,r),(.061,r)],16)
        turn('soot',(0,6.722,0),[(0,.617),(.22,.607)],16)
        loop('granite',0,6.92,0,.579,.579,.08,20,UP)
        for i in range(10):
            y=1.361+i*.461
            z=.806-.066*(y-1.32)
            flute('iron',[(-.177,y,z-.133),(-.177,y,z+.07),(.177,y,z+.07),(.177,y,z-.133)],.03)

    def ridge(self):
        block('darkWood',0,.061,0,1.964,.122,.273)
        rod('slate',(-1,.153,0),(1,.153,0),.145,True)
        for x in [-.841,-.432,0,.432,.841]:
            band=loop('copperPatina',0,.157,0,.146,.146,.026,14)
            rotate(band,pi/2,UP,(0,0,0))
            band.location += c.to_blender((x,0,0))

    def eave(self):
        palette = dict(blackwell=('weatheredStone','iron','slate'),
                       yoimi=('cedarWood','lacquer','slate'),alden=('marble','brass','sandstone'),
                       ashport=('darkWood','rust','copperPatina'),kalmor=('basalt','copper','iron'),
                       mornhall=('granite','bronze','marble'),sylvane=('cedarWood','bamboo','thatch'),
                       velk=('lacquer','copper','snowRoof'))
        base,edge,cap=palette.get(self.city,('stone','granite','marble'))
        block(base,0,.153,-.109,2,.306,.206)
        block(edge,0,.309,-.055,2,.078,.314)
        block(base,0,.409,0,2,.135,.424)
        block(cap,0,.523,0,2,.104,.495)
        if self.city in ('yoimi','velk','sylvane'):
            for i in range(7):
                u=1.98*((i+.5)/7-.5)
                rod(edge,(u,.16,-.12),(u,.323,.245),.073,True)
        elif self.city in ('alden','mornhall','blackwell'):
            n = 4 if self.city=='alden' else 3
            for i in range(n):
                x=(2*i+1-n)/n
                flute(edge,arc(x,.018,.012,1/n-.038,.253,self.city=='blackwell'),.036)
                if self.city=='mornhall':
                    diamond(cap,x,.156,.056,.119,.1,.027)
        else:
            for i in range(5):
                block(base,.4*(i-2),.206,.039,.162,.293,.169)
                if self.city=='kalmor':
                    disc(edge,.4*(i-2),.167,.116,.05,.061,8)
            if self.city=='ashport':
                rod('copperPatina',(-1,.419,.239),(1,.419,.239),.05,True)

    def quoin(self):
        for i in range(6):
            for s in BOTH:
                size=.523 if (s==1)==bool(i%2) else .298
                x=.268-size/2 if s==1 else .17
                z=.17 if s==1 else .268-size/2
                block('weatheredStone' if i%3==0 else 'stone',x,i*.334+.163,z,
                      size if s==1 else .187,.326,.187 if s==1 else size,.029)

    def planter(self):
        block('darkWood',0,.138,0,1.371,.276,.382)
        block('mud',0,.277,0,1.24,.086,.32)
        block('cedarWood',0,.274,.178,1.41,.129,.104)
        for s in BOTH:
            block('iron',.458*s,.154,0,.095,.307,.474)
        for i in range(5):
            x=.249*(i-2)
            c.canopy('leaves',(x,.422,.023),.263,'leaf',layers=2,cards=8,seed=17+i)
            for s in BOTH:
                p=(x+s*.057,.538+sin(i*2+s)*.06,.121*s)
                rod('leaf',(x,.295,.027),p,.018)
                turn('velvet' if s==1 else 'terracotta',p,[(0,.023),(.064,.077),(.098,.06)],6,0)

    def quay(self):
        block('weatheredStone',0,.938,-.098,4,1.876,.675,.04)
        block('basalt',0,.151,-.048,4,.302,.773,.035)
        for i in range(5):
            block('granite',.8*(i-2),1.914,-.047,.799,.243,.779,.03)
        for s in BOTH:
            x=1.297*s
            block('basalt',x,.789,.242,.412,1.564,.193)
            disc('iron',x,1.405,.341,.159,.087,16)
            disc('rust',x,1.405,.398,.073,.089,12)
            loop('iron',x,1.218,.404,.191,.211,.039,16)



def catalog():
    for part in PARTS:
        for tier in ((2,) if part in SINGLE else (1,2,3)):
            yield f'arch.{part}.t{tier}', (part,tier,None)
    for tag in VARIANTS+EXTRAS:
        part,_,suffix = tag.partition('.')
        yield f'arch.{tag}', (part,2,suffix if suffix in CITIES else None)


def dimensions():
    src=(ROOT/'city-kit-base.js').read_text(encoding='utf8')
    table=src.split('const cityPartDimensions',1)[1].split('});',1)[0]
    result={k:[float(v) for v in values.split(',')]
            for k,values in re.findall(r'(\w+)\s*:\s*\[([\d. ,]+)\]',table)}
    assert set(PARTS) <= result.keys()
    result.update(stepRun=[1,1.5,3],toriiSteps=[4,1.5,3])
    return result


def parse_glb(raw):
    magic,version,length,jlen,jtype=struct.unpack_from('<4sIII4s',raw)
    assert (magic,version,length,jtype)==(b'glTF',2,len(raw),b'JSON') and jlen%4==0
    doc=json.loads(raw[20:20+jlen])
    size,tag=struct.unpack_from('<I4s',raw,20+jlen)
    data=memoryview(raw)[28+jlen:]
    assert tag==b'BIN\0' and len(data)==size and size%4==0
    assert 0<=size-doc['buffers'][0]['byteLength']<4
    assert doc['asset']['version']=='2.0' and 'images' not in doc and 'extensionsRequired' not in doc
    assert len(doc['nodes'])==len(doc['meshes'])==1 and doc['nodes'][0]['mesh']==0

    def read(index,kind,components):
        acc=doc['accessors'][index]
        view=doc['bufferViews'][acc['bufferView']]
        fmt={5121:'B',5123:'H',5125:'I',5126:'f'}[acc['componentType']]
        assert acc['type']==kind and fmt in components
        assert fmt!='B' or acc['normalized']
        assert acc['count']>0 and view['buffer']==0 and not acc.get('byteOffset')
        start=view['byteOffset']
        end=start+view['byteLength']
        assert 0<=start<end<=size and start%4==0
        width={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[kind]
        result=list(struct.iter_unpack('<'+str(width)+fmt,data[start:end]))
        assert len(result)==acc['count'] and all(isfinite(x) for row in result for x in row)
        return result

    def chunks():
        for prim in doc['meshes'][0]['primitives']:
            assert prim.get('mode',4)==4
            mat=doc['materials'][prim['material']]['name']
            assert mat in c.ALL_MATERIALS, mat
            a=prim['attributes']
            p=read(a['POSITION'],'VEC3','f')
            n=read(a['NORMAL'],'VEC3','f')
            uv=read(a['TEXCOORD_0'],'VEC2','f')
            ao=read(a['COLOR_0'],'VEC4','B')
            idx=read(prim['indices'],'SCALAR','HI')
            assert len(p)==len(n)==len(uv)==len(ao)
            assert all(.996<x*x+y*y+z*z<1.004 for x,y,z in n)
            assert all(r==g==b and alpha==255 for r,g,b,alpha in ao)
            assert len(idx)%3==0 and max(idx)[0]<len(p)
            yield mat,p,n,uv,ao,idx,doc['materials'][prim['material']]['doubleSided']
    return doc['meshes'][0]['name'],list(chunks())


def inspect(raw,ident):
    name,batches=parse_glb(raw)
    assert name==ident
    mats=[b[0] for b in batches]
    assert len(set(mats))==len(mats)
    positions=[v for b in batches for v in b[1]]
    lo,hi=[list(map(op,zip(*positions))) for op in [min,max]]
    dims=[round(b-a,6) for a,b in zip(lo,hi)]
    count=sum(len(b[5])//3 for b in batches)
    part=ident.split('.')[1]
    flat=[]
    for _,points,_,_,_,indices,_ in batches:
        for j in range(0,len(indices),3):
            a,b,d=(points[indices[j+k][0]] for k in range(3))
            if abs(a[1]-b[1])+abs(a[1]-d[1])<1e-6:
                area=((b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]))*.5
                if area>.002:
                    flat.append(((a[0]+b[0]+d[0])/3,a[1],(a[2]+b[2]+d[2])/3,area))
    def tread(y,x,z,w,d):
        area=sum(v for px,py,pz,v in flat if abs(y-py)<1e-5 and abs(px-x)<w/2 and abs(pz-z)<d/2)
        assert area>w*d*.52,(ident,y,area)
    if part in ('stepRun','toriiSteps','straightStair'):
        n=12 if part=='straightStair' else 10
        w,h,d=dims
        for j in range(n):
            tread(h*(j+1)/n,0,d*((j+.5)/n-.5),w,d/n)
    elif part=='switchbackStair':
        for j in range(7):
            tread((j+1)*1.8/7,-.849,-2.1+3.1*(j+.5)/7,1.62,3.1/7)
            tread((j+8)*1.8/7,.849,1-3.1*(j+.5)/7,1.62,3.1/7)
    elif part=='spiralStair':
        for j in range(16):
            assert sum(v for _,y,_,v in flat if abs(y-(j+1)*4.2/16)<1e-5)>.2
    elif part in ('archBridge','drawbridge'):
        assert sum(v for _,y,_,v in flat if abs(y)<1e-6)>16
    assert len({color[0] for b in batches for color in b[4]})>1
    return dict(dimensions=dims,materials=mats,triangles={'lod0':count},
                sha256=sha256(raw).hexdigest()),lo,hi


def continuous_edges(raw):
    """不改变 B0 的顶点位置、材质、AO 或三角形，只合并同一面延伸到圆边的 UV。
    按 B0 的求值顺序定位梁和浮雕，中心多边形与相邻半倒角共用投影。
    """
    name,chunks=parse_glb(raw)
    graph=bpy.context.evaluated_depsgraph_get()
    offsets={m:0 for m,*_ in chunks}
    charts={m:{} for m in offsets}
    slopes={m:{} for m in offsets}
    for obj in sorted(bpy.context.scene.objects,key=lambda o:o.name):
        mat=obj.data.materials[0].name
        if obj.get('roundover'):
            polygon=0
            for group in obj['roundover']:
                slot=obj.data.polygons[polygon].material_index
                target=obj.data.materials[slot].name
                charts[target][offsets[target]]=group
                offsets[target]+=group
                polygon+=(group+2)//3+1
        else:
            data=obj.evaluated_get(graph).data
            count=sum(t.area>1e-12 for t in data.loop_triangles)
            if obj.get('tile_axis'):
                for j in range(offsets[mat],offsets[mat]+count):
                    slopes[mat][j]=obj['tile_axis']
            offsets[mat]+=count
    glb=c._GLB(name)
    for mat,p,n,uv,ao,index,double in chunks:
        assert offsets[mat]*3==len(index),mat
        tris=[]
        points=list(map(Vector,p))
        normals=list(map(Vector,n))
        colors={(i,tuple(normals[i])):a[0] for i,a in enumerate(ao)}
        end=0
        for j in range(0,len(index),3):
            ids=[index[j+v][0] for v in range(3)]
            if j//3 in charts[mat]:
                a,b,d=(points[k] for k in ids)
                normal=(b-a).cross(d-a).normalized()
                end=j+3*charts[mat][j//3]
            coords=c.box_uv([points[k] for k in ids],normal) if j<end else [uv[k] for k in ids]
            axis=slopes[mat].get(j//3)
            if axis:
                # 庑殿端坡向正脊收窄，瓦片以世界米为单位裁边，V 保持坡面弧长。
                coords=[(points[k][abs(axis)-1]*c.UV_SCALE*(1 if axis>0 else -1),uv[k][1]) for k in ids]
            tris.append(tuple((k,normals[k],u) for k,u in zip(ids,coords)))
        glb.primitive(mat,tris,points,colors,double)
    return glb.encode()


def build(folder,ident,part,tier,city):
    c.reset()
    kit=Kit(part,tier,city)
    kit.make()
    file=ident[5:]+'.glb'
    path=folder/file
    info=c.export_glb(path,ground=part not in ANCHORS or part=='dome',name=ident,
                      uv_scale=c.UV_SCALE,ao_samples=16,ao_distance=.6)
    raw=continuous_edges(path.read_bytes())
    path.write_bytes(raw)
    measured,_,_=inspect(raw,ident)
    assert measured['triangles']['lod0']==info['triangles'] and measured['materials']==info['materials']
    walk=part in ('archBridge','drawbridge','gallery','stepRun','toriiSteps') or part.endswith('Stair')
    return dict(file=file,part=part if part in PARTS else None,tier=tier,variant=city,
                anchor=ANCHORS.get(part,'ground-center'),lights=kit.lights,pivots=kit.pivots,
                collider='walk' if walk else 'none',**measured)


def audit(entries,staged,verbose):
    required=dict(catalog())
    assert len(required)==111 and set(entries)==set(required)
    expected=dimensions()
    docs=dict(version=1,kit='arch',up='+Y',front='+Z',unit='m',assets=entries)
    meta=(json.dumps(docs,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode()
    total=len(meta)
    problems=[]
    worst=0
    for key,(part,tier,city) in required.items():
        entry=entries[key]
        assert entry['file']==key[5:]+'.glb'
        assert (entry['part'],entry['tier'],entry['variant'])==(part if part in PARTS else None,tier,city)
        assert entry['anchor']==ANCHORS.get(part,'ground-center')
        data=(staged.get(key,OUT)/entry['file']).read_bytes()
        result,lo,hi=inspect(data,key)
        assert all(entry[k]==v for k,v in result.items()), key
        for p in entry['pivots']:
            assert set(p['materials'])<=set(entry['materials']) and len(p['axis'])==len(p['point'])==3,key
        if entry['lights']:
            assert set(entry['materials']) & {'light','stainedGlass','paper','daylight'}
        tris=entry['triangles']['lod0']
        landmark=part in LANDMARKS
        limit = 18000 if landmark else 6000 if part.endswith('Roof') else 4000
        dims=entry['dimensions']
        err=max((abs(a/b-1) for a,b in zip(dims,expected.get(part,dims))),default=0)
        if part=='eave':
            err=max(err,abs(dims[0]/2-1))
        worst=max(worst,err)
        errors=[]
        if err>.05: errors.append('dimensions')
        if tris>limit: errors.append('triangles')
        if len(data)>(900000 if landmark else 300000): errors.append('bytes')
        if part in ('clockFace','roseWindow'):
            if abs(lo[1]+hi[1])>.0002: errors.append('center')
        elif part in ('archBridge','drawbridge'):
            if not lo[1]<0<hi[1]: errors.append('deck')
        elif abs(lo[1])>.0001: errors.append('floor')
        total+=len(data)
        if verbose or errors:
            print(f'{key:35} {tris:6} tri  {len(data):7} B  {dims}  {" ".join(errors)}',flush=True)
        if errors:
            problems.append(key)
    print(f'{len(entries)} GLBs + manifest: {total} bytes, max size deviation {worst:.4%}, '
          f'{len(problems)} invalid. Materials, GLB indices, floats, AO, sha256 checked.',flush=True)
    if problems or total>7000000:
        raise ValueError(f'Budget or dimensions: {total} B, {problems}')
    return meta



# Regional assets use the same exporter and verifier as the original kit.
# -- --regions bakes just the additional GLBs, with an independent coarse mesh.
class Region:
    def __init__(self, key, far):
        self.far = far
        self.rng = c.reset(int(sha256(key.encode()).hexdigest()[:8],16))
        self.lights = []
        self.mount = {}

    def box(self, mat, pos, size, edge=0):
        return c.box(mat,pos,size,mat,0 if self.far else edge,1)

    def rod(self, mat, a,b,r,n=7):
        return c.beam(mat,a,b,r,mat,max(4,n//2) if self.far else n)

    def turn(self, mat, pos, profile, n=12):
        return c.lathe(mat,pos,profile,mat,max(5,n//2) if self.far else n)

    def disc(self, mat, pos, r,h,n=12):
        return self.turn(mat,pos,[(-h/2,r),(h/2,r)],n)

    def light(self, pos, color='#ffcb82', power=.6):
        self.lights.append(dict(point=list(pos),kind='lamp',color=color,
                                intensity=power,distance=6,pool=2.2))

    def roof(self, mat, pos,w,d,h,lift=.18):
        return c.roof('eaves',pos,w,d,h,mat,lift=lift,tiles=2 if self.far else 9,
                      rows=2 if self.far else 4,rib=0 if self.far else .04)

    def lamp(self,x,y,z,r=.22,mat='paper'):
        self.turn(mat,(x,y,z),[(-1.3*r,.62*r),(-.7*r,r),(.7*r,r),(1.3*r,.62*r)],10)
        for s in (-1,1):
            self.disc('bronze',(x,y+s*1.27*r,z),.78*r,.31*r,8)
        self.light((x,y,z))

    def wheel(self,x,y,z,r,mat='darkWood',n=12):
        # Rim in XY, axle along Z.
        p = [(x+r*cos(i*tau/n),y+r*sin(i*tau/n),z) for i in range(n)]
        for i,a in enumerate(p):
            self.rod(mat,a,p[(i+1)%n],r*.069,5)
            if i%2==0:
                self.rod('wood',(x,y,z),a,r*.046,5)
        self.rod('bronze',(x,y,z-.15*r),(x,y,z+.15*r),r*.16,10)

    def span(self, length, depth, deck, stone, rail):
        # Flat deck across an arch, with solid spandrels up to the coping.
        a = length*.405
        rise = deck-.56
        sides = 8 if self.far else 20
        for s in (-1,1):
            self.box(stone,(s*(a+length/2)/2,(deck-.3)/2,0),
                     (length/2-a,deck-.3,depth),.04)
        for i in range(sides):
            u,v = i*pi/sides,(i+1)*pi/sides
            section=[(-a*cos(t),.06+rise*sin(t)) for t in (u,v)]
            section += [(x,deck-.29) for x,_ in reversed(section)]
            points=[(x,y,z) for z in (-depth/2,depth/2) for x,y in section]
            c.mesh('voussoir',points,[(3,2,1,0),(4,5,6,7)]+
                   [(j,(j+1)%4,(j+1)%4+4,j+4) for j in range(4)],
                   stone if i%3 else 'weatheredStone')
        self.box('wetCobble',(0,deck-.15,0),(length,.3,depth+.14),.025)
        for s in (-1,1):
            z=s*.48*depth
            self.box(rail,(0,deck+.89,z),(length,.15,.21),.022)
            for i in range(7):
                x=(length-.32)*(i/6-.5)
                self.box(stone,(x,deck+.46,z),(.26,.94,.26),.025)
                if not self.far and i%3==0:
                    self.disc('bronze',(x,deck+1,z),.16,.13,8)
            if not self.far:
                c.arch('archivolt',(0,.06,s*depth/2),2*a,rise,.22,.16,'granite',steps=10)
        self.mount.update(deckY=deck,axis='X',clearWidth=depth*.96-.32)


def regions(out, names, draw, fallback):
    """Stage both levels before publishing. Preserve unknown manifest entries."""
    path = out/'manifest.json'
    manifest = json.loads(path.read_bytes())
    kit = manifest['kit']
    assets = manifest['assets']
    with TemporaryDirectory(dir=out) as tmp:
        folder=Path(tmp)
        for name in names.split():
            key = kit+'.'+name
            assert key not in assets or assets[key].get('family')=='regional',key
            levels=[]
            for far in (False,True):
                a=Region(key,far)
                draw(a,name)
                bpy.context.view_layer.update()
                objects=list(bpy.context.scene.objects)
                bounds=[c.to_three(o.matrix_world@Vector(v)) for o in objects for v in o.bound_box]
                # Center footprint on the ground anchor, including asymmetric protrusions.
                offset=Vector([(min(col)+max(col))/2 for col in zip(*bounds)])
                offset.y=min(p.y for p in bounds)
                for o in objects:
                    o.location -= c.to_blender(offset)
                if not far:
                    for light in a.lights:
                        light['point']=[round(v,5) for v in Vector(light['point'])-offset]
                    mount=a.mount
                    lights=a.lights
                filename=name+('.lod1' if far else '')+'.glb'
                file=folder/filename
                c.export_glb(file,name=key,max_triangles=5800,max_bytes=400000)
                info,lo,hi=inspect(file.read_bytes(),key)
                assert abs(lo[1])<.0001
                levels.append(dict(file=filename,bytes=file.stat().st_size,**info))
            near,far=levels
            tris=near['triangles']
            tris['lod1']=far.pop('triangles')['lod0']
            assert tris['lod1']<tris['lod0'],(key,tris)
            assets[key]=dict(**near,lod1=far,part=None,tier=2,variant=None,family='regional',
                             anchor='ground-center',collider='walk' if 'deckY' in mount else 'none',
                             pivots=[],lights=lights,mount=mount,fallback=fallback[name])
            print(key,near['dimensions'],tris,flush=True)
        verify_regions(folder,assets)
        target=folder/'manifest.json'
        options=dict(separators=(',',':')) if kit=='arch' else dict(indent=2)
        target.write_bytes((json.dumps(manifest,allow_nan=False,**options)+'\n').encode())
        for file in folder.glob('*.glb'):
            file.replace(out/file.name)
        target.replace(path)


def verify_regions(folder,assets):
    for key,entry in assets.items():
        if entry.get('family')!='regional':
            continue
        assert entry['fallback'] in assets,(key,entry['fallback'])
        for j,row in enumerate((entry,entry['lod1'])):
            raw=(folder/row['file']).read_bytes()
            data,lo,hi=inspect(raw,key)
            assert data['triangles']['lod0']==entry['triangles']['lod'+str(j)]
            assert all(row[k]==data[k] for k in ('materials','dimensions','sha256'))
            assert len(raw)==row['bytes'] and abs(lo[1])<1e-5


TOWN = """cornerHouse slopeFoot canalLock quaySteps canopyJoint liftHead
sunWell portBeacon forgeFlue mineBell stoneGate canalSpan fishingPier lighthouse
windmill waterwheel hillKeep watchTower snowDome heatPipe forgeTower machiya
clockTower plazaFountain"""
TOWN_BACKUP = dict(zip(TOWN.split(),('arch.'+k for k in """
redBrick.t2 quayWall drawbridge.t2 stepRun.stone gallery.t2 lift.t2
sundial.t2 spire.t2 chimney.t2 giantBell.t2 stoneArchway.t2 archBridge.t2
gallery.t2 spire.t2 spire.t2 clockFace.t2 redBrick.t2 spire.t2 dome.t2
column.t2 chimney.t2 nagaya.t2 spire.t2 sundial.t2""".split()),strict=True))


def town(a,k):
    box,rod,turn,disc=a.box,a.rod,a.turn,a.disc
    sides=(-1,1)
    if k in ('cornerHouse','machiya'):
        east=k=='machiya'
        frame='lacquer' if east else 'darkWood'
        wall='plaster' if east else 'brick'
        box('granite',(0,.26,0),(6.24,.52,5.2),.06)
        box(wall,(0,2.89,0),(6,4.85,5),.04)
        for y in (.6,2.87,5.23):
            box(frame,(0,y,0),(6.24,.22,5.18),.022)
        for s in sides:
            for z in (-2.49,0,2.49):
                box(frame,(s*2.98,2.9,z),(.21,5.14,.21))
            for y in (1.75,4.1):
                for x in (-1.98,1.98):
                    if s<0 and y<2: continue
                    box('paper' if east else 'glass',(x,y,s*2.51),(1.36,1.31,.1))
                    box(frame,(x,y-.68,s*2.58),(1.6,.12,.27),.013)
                    c.lattice('shutter',(x,y,s*2.59),1.41,1.37,.085,frame,
                              cols=1 if a.far else 5 if east else 2,rows=1 if a.far else 3,bar=.06,bevel=0)
            box('glass',(s*3.02,4.1,0),(.09,1.42,3.94))
            if not a.far:
                for i in range(-4,5):
                    box(frame,(s*3.09,4.1,i*.49),(.11,1.56,.07))
            box(frame,(s*.83,1.48,2.6),(.17,2.92,.19))
            a.lamp(s*1.04,2.32,2.91,.21)
        box('cedarWood',(0,1.32,2.55),(1.6,2.62,.15),.035)
        box('brass',(0,1.19,2.65),(1.6,.12,.05))
        a.roof('slate' if east else 'tile',(0,5.33,0),6.92,6.3,1.96,.34 if east else .04)
        # Match the roof grid at the short ends. Close both gables under the eaves.
        for sign in sides:
            x=sign*3
            n=2 if a.far else 4
            rim=[]
            for j in range(-n,n+1):
                t=j/n
                y=5.30+1.96*(1-abs(t))**1.55+(.34 if east else .04)*(3/3.46)**4*t*t
                rim.extend([(x,5.17,t*3.11),(x,y,t*3.11)])
            c.mesh('gable',rim,[(j,j+1,j+3,j+2) for j in range(0,4*n,2)],wall,double_sided=True)
            box(frame,(sign*3.04,6.19,0),(.14,1.94,.16))
            for side in sides:
                rod(frame,(sign*3.04,5.32,side*1.49),(sign*3.04,6.75,0),.062)
            box(frame,(0,5.4,sign*2.54),(6.16,.27,.21))
        rod(frame,(-3.6,7.29,0),(3.6,7.29,0),.13)
        if east:
            a.roof('slate',(0,2.91,2.43),6.89,2.06,.62)
            c.cloth('noren',(0,2.29,3.31),1.8,.66,'velvet',folds=3,rows=2)
        else:
            turn('weatheredStone',(2.42,0,2.02),[(0,1.12),(.5,1.14),(.72,.97),(5.15,.97),(5.4,1.16)])
            disc('glass',(2.42,4.03,2.02),1,1.04)
            for i in range(8):
                t=i*tau/8
                rod(frame,(2.42+cos(t),3.42,2.02+sin(t)),(2.42+cos(t),4.64,2.02+sin(t)),.055)
            turn('copperPatina',(2.42,5.33,2.02),[(0,1.4),(.32,1.04),(2.51,.08)])
            disc('brass',(2.42,7.92,2.02),.13,.39)
    elif k in ('slopeFoot','quaySteps'):
        steps=k=='quaySteps'
        for i in range(10):
            h=(i+1)*.18 if steps else 1.8-i*.15
            box('weatheredStone' if i%3 else 'granite',(0,h/2 if steps else 1.8-h/2,1.8-i*.4),
                (3.6 if steps else 6,h,.4),.02)
        for s in sides if steps else ():
            obj=c.trim('coping',[(0,.28,0),(4,2.08,0)],.2,.34,'granite')
            c.rotate(obj,pi/2)
            obj.location+=c.to_blender((s*(1.88 if steps else 2.86),0,2))
        if steps:
            a.mount.update(axis='-Z',deckY=1.8,clearWidth=3.4,treads=10)
        else:
            box('stone',(0,1.94,0),(6.2,.28,4.2),.026)
            for s in sides:
                box('basalt',(2.6*s,1,1.6),(.55,2,.55),.035)
            box('basalt',(0,1.71,2.01),(6.08,.16,.13),.02)
            for x in (-2.5,-1.5,-.5,.5,1.5,2.5):
                for j in range(3):
                    box('granite' if j==1 else 'weatheredStone',(x,.28+j*.53,2.02),(.99,.52,.09),.026)
            a.mount.update(topY=2.08)
    elif k in ('canalLock','stoneGate'):
        gate=k=='stoneGate'
        for s in sides:
            x=s*2.56
            box('basalt',(x,.41,0),(1.34,.82,1.85),.07)
            box('granite',(x,2.28,0),(1.04,3.7,1.44),.04)
            for y in (1,3.59,4.17):
                box('weatheredStone',(x,y,0),(1.24,.18,1.7),.03)
            a.lamp(x,2.61,1,.25)
            if not a.far:
                box('bronze',(x,2.61,.81),(.57,.81,.29),.03)
            if not gate:
                rod('iron',(s*1.65,1,0),(s*1.65,4.34,0),.07)
        if gate:
            c.arch('portal',(0,3.32,0),4.7,1.64,.68,1.41,'weatheredStone',steps=6 if a.far else 14)
            for s in sides:
                box('stone',(2.58*s,4.91,0),(1.11,1.31,1.48))
                a.roof('slate',(2.58*s,5.55,0),1.88,2.17,.9)
            box('bronze',(0,4.99,.71),(.72,1,.26),.06)
            a.mount.update(axis='Z',clearWidth=3.7,clearHeight=3.3)
        else:
            box('darkWood',(0,1.15,0),(4.13,2.3,.35),.03)
            for i in range(-4,5):
                box('iron' if i%3==0 else 'wood',(i*.45,1.15,.19),(.14,2.3,.11))
            box('iron',(0,4.25,0),(6.15,.32,1.26))
            rod('bronze',(-2,4.66,0),(2,4.66,0),.27)
            a.wheel(0,4.63,.53,.64,'copper',10)
            rod('iron',(0,4.63,0),(0,4.63,.56),.12)
    elif k=='canalSpan':
        a.span(8,3.4,2.4,'stone','lacquer')
    elif k in ('fishingPier','canopyJoint','watchTower','liftHead','mineBell'):
        pier=k=='fishingPier'
        lift=k=='liftHead'
        watch=k=='watchTower'
        bell=k=='mineBell'
        deck=1.45 if pier else 5.2 if watch else .32 if lift or bell else 3.5
        length=6 if pier else 4
        height=deck+(.6 if pier else 5.94 if lift else 3.74 if bell else 2.45)
        frame='iron' if lift else 'darkWood' if bell else 'cedarWood'
        box(frame,(0,deck-.21,0),(length-.1,.24,2.93))
        count=6 if a.far else 16
        for i in range(count):
            box('wood',((i+.5)*length/count-length/2,deck-.07,0),
                (length/count-.009,.14,3.2),.012)
        for s in sides:
            z=s*1.41
            end=length/2-.22
            for x in (-end,end):
                rod(frame,(x,0,z),(x,height,z),.17,8)
                for y in (.2,height-.2):
                    disc('bronze' if not pier else 'thatch',(x,y,z),.201,.22,8)
                if watch or pier or k=='canopyJoint':
                    rod(frame,(x,.22,z),(-x,deck-.25,z),.108)
                else:
                    rod(frame,(x,.48,z),(x,height-.47,-z),.094)
            if pier: continue
            box(frame,(0,height,z),(4.45,.25,.32),.025)
            if watch or k=='canopyJoint':
                rod(frame,(-end,deck+1,z),(end,deck+1,z),.075)
                rod('thatch',(-end,deck+1,z),(0,height,z),.051)
                rod('thatch',(end,deck+1,z),(0,height,z),.051)
                if not a.far:
                    for x in (-1,-.5,0,.5,1):
                        rod(frame,(x,deck,z),(x,deck+1,z),.04)
        if pier or k=='canopyJoint':
            a.mount.update(deckY=deck,axis='X',clearWidth=2.46)
        if watch or bell:
            a.roof('thatch' if watch else 'copperPatina',(0,height+.2,0),5.3,4.5,1.73)
            if watch:
                a.lamp(0,height-.38,1.41,.26)
                for x in (-.39,.39):
                    rod(frame,(x,0,1.83),(x,deck,1.56),.06)
                for i in range(1,15):
                    rod('wood',(-.4,i*.35,1.83-.018*i),(.4,i*.35,1.83-.018*i),.044)
            else:
                rod('darkWood',(0,height,-1.64),(0,height,1.64),.22)
                turn('bronze',(0,1.38,0),[(0,1.07),(.2,1.07),(.36,.86),(1.62,.63),(1.93,.42),(2,.16),(2.7,.16)],16)
                disc('brass',(0,1.93,0),.85,.12,16)
                disc('iron',(0,1.27,0),.18,.37)
        elif lift:
            rod('iron',(0,height,-1.7),(0,height,1.7),.29)
            a.wheel(0,height,1.79,.85,'copper')
            for y in (.47,2.94):
                box('iron',(0,y,0),(2.63,.21,2.42),.036)
            for s in sides:
                rod('iron',(s,2.94,0),(s*.18,height,0),.06)
                for z in (-1,1):
                    rod('bronze',(s*1.16,.56,z),(s*1.16,2.87,z),.071)
            for y in (1,1.56):
                box('iron',(0,y,-1),(2.45,.11,.12))
            a.mount.update(axis='Z',deckY=.575,clearWidth=2.1,clearHeight=2.25)
        elif not pier:
            for x in (-1.78,1.78):
                rod(frame,(x,height,-1.56),(x,height,1.56),.13)
                a.lamp(x,height-.32,1.42,.19)

    elif k in ('sunWell','plazaFountain'):
        dial=k=='sunWell'
        turn('marble',(0,0,0),[(0,1.95),(.21,1.95),(.3,1.68),(.56,1.68),(.63,1.76),
                              (.74,1.76),(.74,1.52),(.46,1.48)],20)
        disc('water',(0,.52,0),1.49,.07,20)
        turn('bronze',(0,.51,0),[(0,.55),(.21,.45),(.5,.22),(.73,.28),(.84,.76),(.93,.81)])
        if dial:
            disc('brass',(0,1.46,0),.82,.062,20)
            c.mesh('gnomon',[(-.53,1.49,0),(.53,1.49,0),(.53,2.53,0)],[(0,1,2)],'bronze',double_sided=True)
            for i in range(12):
                t=i*tau/12
                rod('bronze',(.56*cos(t),1.49,.56*sin(t)),(.78*cos(t),1.49,.78*sin(t)),.023)
        else:
            turn('marble',(0,1.44,0),[(0,.22),(.5,.15),(.68,.54),(.76,.54)])
            disc('water',(0,2.21,0),.48,.06)
            for i in range(6):
                u=cos(i*tau/6)
                v=sin(i*tau/6)
                path=[(.41,2.23),(.75,2.31),(1.04,2.13),(1.2,1.76),(1.31,.53)]
                for (r,y),(p,h) in zip(path,path[1:]):
                    rod('water',(r*u,y,r*v),(p*u,h,p*v),.044)
    elif k in ('portBeacon','lighthouse','windmill','clockTower'):
        small=k=='portBeacon'
        mill=k=='windmill'
        clock=k=='clockTower'
        r,h=(.36,2.41) if small else (1.91,7.6) if mill else (1.58,9.3)
        turn('darkWood' if small else 'brick' if clock else 'plaster',(0,0,0),
             [(0,1.23*r),(.13*h,1.18*r),(.19*h,1.06*r),(h,.71*r)],16)
        for f in (.12,.49,.86):
            disc('copper' if small or clock else 'brick',(0,f*h,0),r*(1.26-.52*f),.06*h,16)
        turn('weatheredStone',(0,h*.92,0),[(0,.86*r),(.05*h,1.15*r),(.08*h,1.15*r)],16)
        if not small:
            box('darkWood',(0,1,1.06*r),(1.25,2.22,.38),.055)
            for i in range(4):
                t=i*pi/2
                for f in (.34,.69):
                    pos=(r*(1.15-.46*f)*cos(t),f*h,r*(1.15-.46*f)*sin(t))
                    obj=box('paper',pos,(.24,.91,.51))
                    c.rotate(obj,-t,pivot=pos)
        if mill:
            rod('bronze',(0,h-.36,0),(0,h-.36,2.8),.32,12)
            for i in range(4):
                t=.42+i*pi/2
                def sail(u,v,z=2.52):
                    return u*cos(t)-v*sin(t),h-.36+u*sin(t)+v*cos(t),z
                rod('darkWood',sail(0,0),sail(4.41,0),.1)
                c.mesh('canvas',[sail(1,.04),sail(4.3,.04),sail(4.3,1.1),sail(1,.44)],
                       [(0,1,2,3)],'parchment',double_sided=True)
                rod('wood',sail(1,.44),sail(4.3,1.1),.064)
                for j in range(1,5):
                    rod('darkWood',sail(j,0,2.55),sail(j,.24+.2*j,2.55),.04)
            cap=h
        elif clock:
            box('granite',(0,h+1.28,0),(2.68,2.58,2.68),.09)
            for y in (h,h+2.56):
                box('bronze',(0,y,0),(3.08,.18,3.08),.024)
            for x in (-1.36,1.36):
                for z in (-1.36,1.36):
                    rod('brass',(x,h,z),(x,h+2.56,z),.088)
            for s in sides:
                rod('brass',(0,h+1.29,s*1.32),(0,h+1.29,s*1.44),1.21,24)
                rod('paper',(0,h+1.29,s*1.44),(0,h+1.29,s*1.46),1.07,24)
                for i in range(12):
                    t=i*tau/12
                    rod('bronze',(.87*cos(t),h+1.29+.87*sin(t),s*1.48),
                        (cos(t),h+1.29+sin(t),s*1.48),.04)
                for x,y in ((.74,1.73),(-.31,1.88)):
                    rod('iron',(0,h+1.29,s*1.51),(x,h+y,s*1.51),.061)
            cap=h+2.58
        else:
            cap=h+1.48*r
            disc('light',(0,(cap+h)/2,0),.66*r,cap-h,12)
            for i in range(8):
                t=i*tau/8
                x,z=.7*r*cos(t),.7*r*sin(t)
                rod('bronze',(x,h,z),(x,cap,z),.057*r)
            a.light((0,(cap+h)/2,.69*r))
        turn('tile' if mill else 'copperPatina',(0,cap,0),
             [(0,1.29*r),(.19*r,1.27*r),(.51*r,.74*r),(1.61*r,.08*r)],16)
        disc('brass',(0,cap+1.65*r,0),.09*r,.41*r)
    elif k=='waterwheel':
        for s in sides:
            z=.68*s
            a.wheel(0,2.46,z,2.15,'darkWood',16)
            for t in sides:
                rod('darkWood',(t,0,1.21*s),(0,2.46,1.21*s),.17)
            box('stone',(0,.18,1.21*s),(2.53,.36,.5),.035)
        rod('iron',(0,2.46,-1.53),(0,2.46,1.53),.26)
        for i in range(16):
            t=i*tau/16
            pos=(2.13*cos(t),2.46+2.13*sin(t),0)
            c.rotate(box('wood',pos,(.62,.12,1.49),.018),t,(0,0,1),pos)
    elif k in ('forgeTower','forgeFlue','heatPipe'):
        if k=='heatPipe':
            for x in (-2.55,0,2.55):
                box('granite',(x,.41,0),(.61,.82,1.25),.05)
                box('snow',(x,.8,0),(.67,.13,1.28),.042)
            for s in sides:
                z=.32*s
                rod('copper',(-3,1,z),(3,1,z),.26,12)
                for x in (-2.55,0,2.55):
                    rod('iron',(x-.08,1,z),(x+.08,1,z),.32,12)
            rod('brass',(0,1,0),(0,1.8,0),.09)
            a.wheel(0,1.71,0,.34,'lacquer',10)
        else:
            big=k=='forgeTower'
            r,h=(1.85,8.4) if big else (.68,4.24)
            turn('basalt',(0,0,0),[(0,r),(.24*h,r),(.41*h,.58*r),(.95*h,.42*r),(h,.55*r)],12)
            disc('cinder',(0,h+.01,0),.46*r,.04)
            for d,f in ((.07,1.06),(.23,1.06),(.46,.61),(.89,.49),(.99,.61)):
                disc('iron',(0,h*d,0),r*f,.044*h)
            for i in range(8):
                t=i*pi/4
                x,z=r*cos(t),r*sin(t)
                rod('copper',(x,.2*h,z),(.54*x,.73*h,.54*z),.068*r)
            if big:
                box('light',(0,1.25,r),(1.46,1.07,.2))
                c.arch('mouth',(0,1.52,r+.11),1.67,.63,.24,.56,'brick')
                for i in range(-2,3):
                    rod('iron',(i*.31,.6,r+.15),(i*.31,1.96,r+.15),.055)
                a.light((0,1.32,r+.36),'#ff8030')
    elif k=='snowDome':
        turn('stone',(0,0,0),[(0,3.29),(.7,3.29),(2.26,2.97)],20)
        turn('snowRoof',(0,2,0),[(0,3.51),(.76,3.12),(1.72,2.52),(2.45,1.54),(2.74,.53)],20)
        for i in range(10):
            x,z=cos(i*tau/10),sin(i*tau/10)
            rod('copper',(3.52*x,2,z*3.52),(2.71*x,3.59,z*2.71),.07)
            rod('copper',(2.71*x,3.59,z*2.71),(.61*x,4.81,z*.61),.07)
        disc('copper',(0,4.81,0),.71,.36)
        box('darkWood',(0,1.06,3.28),(1.61,2.12,1.26),.06)
        box('snow',(0,2.18,3.34),(1.97,.29,1.44),.094)
        for s in sides:
            a.lamp(.79*s,1.54,4,.19)
            box('paper',(1.92*s,1.41,2.49),(.89,.71,.46))
    elif k=='hillKeep':
        box('stone',(0,2.66,0),(6.5,5.32,4.6),.08)
        box('darkWood',(0,1.61,2.33),(2.55,3.22,.24))
        c.arch('portal',(0,2.73,2.48),2.78,1.21,.39,.32,'granite')
        for s in sides:
            x=s*3.12
            turn('granite',(x,0,1.87),[(0,1.39),(1,1.34),(1.25,1.15),(6.58,1.15),(6.92,1.43),(7.21,1.43)])
            for i in range(8):
                t=i*tau/8
                pos=(x+1.16*cos(t),7.52,1.87+1.16*sin(t))
                c.rotate(box('weatheredStone',pos,(.44,.66,.6),.024),-t,pivot=pos)
            for y in (2.2,4.51):
                box('iron',(x,y,3.02),(.23,.97,.11))
            c.cloth('banner',(s*1.68,4.42,2.39),.67,1.96,'velvet',folds=2,rows=3)
            for i in range(-3,4):
                box('granite',(i*.93,5.59,s*2),(.61,.55,.58),.024)
    else:
        raise KeyError(k)


def main():
    argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    manifest=OUT/'manifest.json'
    if argv==['--regions']:
        return regions(OUT,TOWN,town,TOWN_BACKUP)
    if argv==['--check']:
        existing=json.loads(manifest.read_bytes())
        assert existing['kit']=='arch' and existing['version']==1
        core={k:v for k,v in existing['assets'].items() if v.get('family')!='regional'}
        audit(core,{},False)
        verify_regions(OUT,existing['assets'])
        assert all('arch.'+name in existing['assets'] for name in TOWN.split())
        assert {p.name for p in OUT.glob('*.glb')}=={r['file'] for a in existing['assets'].values() for r in (a,a.get('lod1')) if r}
        return
    selected=set(argv[1:]) if argv[:1]==['--only'] else set(dict(catalog()))
    assert selected and selected<=set(dict(catalog()))
    entries=json.loads(manifest.read_bytes())['assets'] if argv else {}
    extra={k:entries.pop(k) for k in list(entries) if entries[k].get('family')=='regional'}
    OUT.mkdir(parents=True,exist_ok=True)
    # 不让加载器读到半套新文件，整套验收后最后替换清单。
    with TemporaryDirectory(dir=OUT) as tmp:
        folder=Path(tmp)
        staged={}
        for key,params in catalog():
            if key in selected:
                print('Baking',key,flush=True)
                entries[key]=build(folder,key,*params)
                staged[key]=folder
        meta=audit(entries,staged,True)
        if extra:
            doc=json.loads(meta)
            doc['assets'].update(extra)
            meta=(json.dumps(doc,separators=(',',':'))+'\n').encode()
        for key in staged:
            file=entries[key]['file']
            (folder/file).replace(OUT/file)
        (folder/'manifest.json').write_bytes(meta)
        (folder/'manifest.json').replace(manifest)
    if not argv:
        regions(OUT,TOWN,town,TOWN_BACKUP)


if __name__=='__main__':
    main()

