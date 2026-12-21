"""原创植被、岩岸与前景件。Blender 4.5 LTS -b -P tools/blender/kit_nature.py

坐标同 common.py。叶形直接裁成多边形，球面法线在 Blender 网格中写入，
导出后按位置逐点复核。随机种子由资产名决定，增删品种不影响其他模型。
"""
import hashlib
import json
from math import cos, sin, tau, sqrt, isfinite
from pathlib import Path
from random import Random
import struct
import sys
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
from mathutils import Vector as V
import common as c

OUT = Path(__file__).resolve().parents[2] / "web/world/scene-assets/models/nature"
Y, X, Z = c.UP, c.RIGHT, c.FRONT
O = V((0, 0, 0))
PHI = 2.39996322973
BLADES_PER_CLUMP = 17


def radial(a):
    return V((cos(a), 0, sin(a)))


def facets(name, points, faces, mat, width):
    obj = c.mesh(name, points, faces, mat, bevel=width, segments=2)
    obj.modifiers.new('Facet highlights', 'WEIGHTED_NORMAL').keep_sharp = True
    return obj


def ring_faces(n, rows):
    faces = [tuple(reversed(range(n))), tuple(range(n*(rows-1), n*rows))]
    for j in range(rows-1):
        for i in range(n):
            k, l = j*n+i, j*n+(i+1) % n
            faces.append((k, l, l+n, k+n))
    return faces


def stem(nodes, radii, sides=5, mat="bark", flutes=0, buried=False, root=False):
    """沿折线平行搬运截面，根颈可带纵向沟槽。"""
    edge = X.copy()
    verts = []
    for i, (p, radius) in enumerate(zip(nodes, radii, strict=True)):
        along = (nodes[min(i+1, len(nodes)-1)]-nodes[max(i-1, 0)]).normalized()
        if i==0 and p.y==0 and along.y>.8:
            along = Y
        if abs(along.dot(edge)) > .98:
            edge = Y if abs(along.y) < .85 else Z
        side = along.cross(edge).normalized()
        edge = side.cross(along)
        for j in range(sides):
            a = tau*j/sides + (i*.061 if flutes else 0)
            r = radius*(1 + flutes*(.7*cos(a*5)+.3*cos(a*3+i*.63)))
            v = p + (edge*cos(a) + side*sin(a))*r
            if root:
                v.y = max(0,v.y)
            verts.append(v)
    # 只在背缝复制一列顶点，复用 common 的连续网格展开，端盖另投影。
    stride = sides+1
    rows = len(nodes)
    points = [verts[j*sides+i%sides] for j in range(rows) for i in range(stride)]
    faces = [(k,k+1,k+1+stride,k+stride) for j in range(rows-1)
             for i in range(sides) for k in (j*stride+i,)]
    if not buried:
        faces += [tuple(reversed(range(sides))),tuple(range(len(points)-stride,len(points)-1))]
    obj = c.mesh("Cambium", points, faces, mat, smooth=True)
    obj["cloth_grid"] = [sides,rows-1]
    if not buried:
        for f in obj.data.polygons[-2:]:
            f.use_smooth = False
    return obj


# 多边形的横向和纵向系数。阔叶有肩，针叶枝梢分叉，柳叶下垂。
SHAPE = {
    "oak": ((0,-1),(.79,-.66),(1,.12),(.76,.59),(.05,1),(-.86,.57),(-.96,-.3)),
    "fir": ((0,-1),(.94,-.19),(.84,.78),(.38,.51),(.1,1.18),(-.32,.52),(-1,.84),(-.9,-.2)),
    "willow": ((0,-1),(1,-.04),(.46,.64),(-.1,1.2),(-.86,.02)),
    "ivy": ((0,-.67),(.96,-1),(.7,-.25),(1,.24),(.54,.22),(0,1),(-.6,.2),(-1,.29),(-.76,-.9)),
}


class Leaves:
    def __init__(self, rng):
        self.rng = rng
        self.verts, self.faces, self.centers, self.sizes = [], [], [], []

    def cluster(self, pos, radius, count=10, kind="oak", flat=.82):
        assert 6 <= count <= 12
        self.sizes.append(count)
        rand = self.rng.uniform
        phase = rand(0, tau)
        for j in range(count):
            # 黄金角分布；每张叶片由自己的切平面向上或向下伸展。
            a = phase+j*PHI+rand(-.18, .18)
            h = 2*(j+rand(.32, .68))/count-1
            spoke = radial(a)*sqrt(1-h*h)
            n = (spoke + Y*(h/flat)).normalized()
            hub = pos + (spoke+Y*(h*flat))*(radius*rand(.51, .71))
            side = Y.cross(n).normalized()
            slope = n.cross(side)
            tilt = rand(-.28, .28) if kind in ("willow", "fir") else rand(-1.2, 1.2)
            u = side*cos(tilt)+slope*sin(tilt)
            v = n.cross(u)
            if kind in ("willow", "fir", "ivy"):
                u, v = -u, -v
            w, length = {"fir": (.44,.76), "willow": (.24,1.08),
                         "ivy": (.42,.53)}.get(kind, (.58,.68))
            u *= radius*w*rand(.87, 1.18)
            v *= radius*length*rand(.82, 1.23)
            shape = SHAPE[kind]
            self.faces.append(tuple(range(len(self.verts), len(self.verts)+len(shape))))
            self.verts.extend(hub + u*x + v*y for x,y in shape)
            self.centers.extend([pos]*len(shape))

    def emit(self, scale, shift):
        if not self.verts:
            return {}
        verts = [p*scale+shift for p in self.verts]
        normals = [((p-q)*scale).normalized() for p,q in zip(self.verts, self.centers)]
        obj = c.mesh("Foliage", verts, self.faces, "leaf", smooth=True, double_sided=True)
        obj.data.normals_split_custom_set_from_vertices([c.to_blender(n) for n in normals])
        return {tuple(c.to_three(obj.location+v.co)): n for v,n in zip(obj.data.vertices, normals)}


def petals(pos, axis, r, mat="velvet", n=6, lift=.45):
    basis = (X if abs(axis.x) < .87 else Z).cross(axis).normalized()
    verts, faces = [], []
    for i in range(n):
        a = i*tau/n
        u = basis*cos(a)+axis.cross(basis)*sin(a)
        v = axis.cross(u)
        k = len(verts)
        outline = ((.01,0),(.67,-.36),(1,-.16),(.95,.23),(.52,.36))
        if r>.22:
            outline = ((.01,0),(.71,-.43),(1,.02),(.64,.44))
        verts.extend(pos+r*(u*x + v*y + axis*(lift*x*x)) for x,y in outline)
        faces.append(tuple(range(k,len(verts))))
    c.mesh("Corolla", verts, faces, mat, smooth=True, double_sided=True)


def roots(leaves, r, reach, n):
    rand = leaves.rng.uniform
    for j in range(n):
        d = radial(j*tau/n+rand(-.15,.15))
        t = d.cross(Y)*rand(-.36,.36)
        tip = (d+t*.4)*reach*rand(.72,1)
        stem([Y*r*2+d*r*.48, (d+t)*r*1.31+Y*r*.58, tip*.78+Y*r*.19, tip],
             [r*.43,r*.49,r*.22,r*.041], 6,root=True)


def conifer(leaves, cedar=False, snow=False):
    rand = leaves.rng.uniform
    H, r, w = (98, 3.8, 6.7) if cedar else (7.6, .235, 1.36)
    def trunk(t):
        return Y*H*t+X*r*.54*sin(t*6)
    stem([trunk(t) for t in (0,.07,.29,.6,.96)],
         [1.3*r,r,.80*r,.51*r,.07*r], 14, flutes=.17)
    roots(leaves,r,1.26*w,7)
    levels = 9 if cedar else 7
    for j in range(levels):
        t = j/levels
        arms = 5 if j < levels-2 else 4
        phase = j*PHI
        for i in range(arms):
            a = phase+(i+rand(-.12,.12))*tau/arms
            d = radial(a)
            base = (.28 if cedar else .19)
            h = base + (.965-base)*t + rand(-.023,.023)
            p = trunk(h)
            extent = w*(1-.72*t)*rand(.86,1.18)
            rad = w*(1-.6*t)*rand(.57,.78)
            q = p+d*extent+Y*rad*(.24+t*.25)
            stem([p, p.lerp(q,.51)-Y*rad*.14, q], [r*.22,r*.13,r*.032], 4, buried=True)
            leaves.cluster(q,rad*(1.19 if cedar else 1),8,"fir",1.19 if cedar else .57)
            if j <= 2 and i%2 == 0:
                leaves.cluster(p.lerp(q,.56),rad*.93,7,"fir",.64)
            if snow:
                # 从枝梢向内收紧的压雪，错开叶隙，边缘露出针叶。
                drift = q+Y*rad*.23
                snow_cap(drift,rad,a)
    if cedar:
        for level in range(8):
            leaves.cluster(trunk(.32+.081*level),w*(.87-.052*level),9,"fir",1.31)
    leaves.cluster(trunk(.968),w*.43,11,"fir",1.43)
    if snow:
        snow_cap(trunk(.98),w*.42,0)


def snow_cap(p,r,a):
    verts = [p+Y*r*.5]
    for j in range(8):
        v = radial(j*tau/8+a)
        verts.append(p+r*(.78*v+Y*(.02+.12*sin(j*4+a))))
    c.mesh("Bough snow", verts, [(0,(i+1)%8+1,i+1) for i in range(8)],
           "snow", smooth=True, double_sided=True)


def sakura_spray(leaves, center, heading, detail, crown=False):
    """沿刚长出的叶簇开一朵盛花、两朵小花。以真实叶面为根，避免缩小后悬空。"""
    # 枝梢仍按每朵两次取样，冠顶与瓣形细节只走独立序列，保持枝叶和场景挂点对齐。
    sample = detail if crown else leaves.rng.uniform
    cards = leaves.faces[-leaves.sizes[-1]:]
    hubs = [sum((leaves.verts[i] for i in face), O)/len(face) for face in cards]
    verts, faces, normals = [], [], []
    for j, size in enumerate((1, .76, .57)):
        aim = radial(heading + (PHI if j == 2 else 0)) + Y*sample(.18, 1.55)
        radius = size*sample(.126, .184)
        idx = max(range(len(cards)), key=lambda i: (hubs[i]-center).dot(aim))
        face, hub = cards[idx], hubs[idx]
        # 盛花和伴花可落在同一叶面，分向两肩。第三朵错开方位，打散外轮廓。
        edge = leaves.verts[face[(1, 4, 3)[j]]]
        outward = (hub-center).normalized()
        pos = hub.lerp(edge, detail(.36, .69)) + outward*(radius*.14)
        axis = (outward + radial(detail(0, tau))*.36 + Y*detail(-.22, .48)).normalized()
        u = (X if abs(axis.x)<.87 else Z).cross(axis).normalized()
        v = axis.cross(u)
        phase = detail(0, tau)
        # 五瓣共用一圈弧边，盛花在两肩之间留浅缺口；小花在远景只占数像素。
        rim = ((-.5,.43),(-.34,.82),(-.15,1),(0,.85),(.14,.98),(.33,.8)) if not j else (
            (-.5,.46),(-.29,.83),(.02,1),(.28,.84))
        start = len(verts)
        for k in range(5):
            length, curl = radius*detail(.81, 1.04), detail(.12, .34)
            for angle, reach in rim:
                a = phase + (k+angle+detail(-.026, .026))*tau/5
                ray = u*cos(a) + v*sin(a)
                verts.append(pos + length*reach*(ray + axis*(curl*reach)))
                normals.append(c.to_blender((axis-ray*(2*curl*reach)).normalized()))
        faces.append(tuple(range(start, len(verts))))
    obj = c.mesh("Cherry spray", verts, faces, "velvet", smooth=True, double_sided=True)
    obj.data.normals_split_custom_set_from_vertices(normals)


def broadleaf(leaves, kind):
    giant, sakura, willow = kind == "giant", kind == "sakura", kind == "willow"
    S = 3.65 if giant else .85 if sakura else 1
    thick = .66 if giant else .32
    rand = leaves.rng.uniform
    if sakura:
        detail = Random("nature.tree.sakura.blossoms").uniform
    def trunk(t):
        return V((.33*sin(5*t), 6.3*t, .21*sin(7*t)))*S
    stem([trunk(t) for t in (0,.09,.26,.45,.63,.8,1)],
         [thick*S*k for k in (1.6,1.27,.94,.96,.64,.47,.16)], 16, flutes=.25)
    roots(leaves, thick*S, (2.45 if giant else 1.54)*S, 9)
    for i in range(9):
        t, a = i/9, i*PHI
        p = trunk(.32+.55*t)
        d, side = radial(a), radial(a+tau/4)
        spread = S*(2.86-1.59*t)*rand(.82,1.18)
        elbow = p+d*spread*.52+Y*S*rand(.31,.86)
        q = p+d*spread+Y*S*rand(1.29,2.32)
        w = thick*S*(.66-.31*t)
        stem([p,elbow,q],[w,w*.63,w*.21],7,flutes=.12,buried=True)
        for j in (-1,0,1):
            twig = q+side*(j*spread*.4)+S*(Y*rand(-.38,.62)+d*rand(-.35,.41))
            stem([elbow if j else q,twig],[w*.36,w*.085],4,buried=True)
            r = S*rand(.8,1.13)
            leaves.cluster(twig,r,8 if sakura else 9,"willow" if willow else "oak", .75)
            if sakura:
                sakura_spray(leaves, twig, a+j*.58, detail)
            if willow and j:
                length = rand(1.68,3.02)
                tail = twig+d*.27-Y*length
                stem([twig,tail],[.028,.004],3)
                for k in range(3):
                    leaves.cluster(twig.lerp(tail,(k+1)/3),.52-.054*k,6,"willow",1.27)
        if i<4 and not willow:
            leaves.cluster(elbow.lerp(q,.42)+Y*S*.62,S*.91,8)
        if giant:
            # 垂下的气生根在树冠下方形成不等长的拱口。
            for sign in (-1,1):
                pend = elbow+side*sign*S*.12
                stem([elbow,pend-Y*S*.54, pend-Y*S*rand(1,2.1)],
                     [.19,.12,.013],4)
    for i in range(6):
        top = trunk(1)+radial(i*PHI)*.82*S+Y*S*rand(.1,.76)
        leaves.cluster(top,S*1.11,11)
        if sakura:
            sakura_spray(leaves, top, i*PHI, detail, crown=True)


def bush(leaves, index):
    width, height, count, shape = ((.52,.49,9,"oak"),(.83,.45,12,"ivy"),
                                   (.38,.91,10,"willow"),(.69,.71,13,"oak"))[index-1]
    rand = leaves.rng.uniform
    for i in range(count):
        f = i/count
        q = radial(i*PHI)*width*sqrt(f)+Y*height*(1-.68*f)
        stem([O,q],[.024,.006],4,buried=True)
        leaves.cluster(q,rand(.18,.33),9,shape)
        if index == 4 and i%2:
            axis = (q+Y*.22).normalized()
            petals(q+axis*.19,axis,.113,"lacquer")


def blades(leaves, p, height, width, length, count, mat):
    """沿抛物线折弯的独立草叶，草尖下压，留出根部阴影。"""
    rand = leaves.rng.uniform
    verts, faces = [], []
    for i in range(count):
        a = PHI*i+rand(-.32,.32)
        d = radial(a)
        t = rand(.13,1)
        side = d.cross(Y)*width*rand(.67,1.25)
        h = height*rand(.73,1.22)
        root = p+d*t*length*.38
        mid = root+Y*h*.56+d*t*length*.27
        tip = root+Y*h*(1-.39*t*t)+d*t*length+X*h*.1
        k = len(verts)
        verts.extend([root-side*.45, root+side*.45, mid+side, mid-side, tip])
        faces.extend([(k,k+1,k+2,k+3),(k+3,k+2,k+4)])
    c.mesh("Bent blades",verts,faces,mat,smooth=True,double_sided=True)


def tuft(leaves,index):
    rand = leaves.rng.uniform
    for i in range(index+1):
        p = radial(i*PHI)*(.12 if index<3 else .22)
        # 单叶已有根、折腰和尖端的几何轮廓，不能再用草簇透明图裁切。
        blades(leaves,p,rand(.21,.32)*index,.015+.006*index,.16*index,BLADES_PER_CLUMP,"leaf")
        if index == 3:
            for j in range(3):
                d = radial(PHI*j+i)
                q = p+d*.25+Y*rand(.71,.93)
                stem([p,q],[.009,.006],3,"moss")
                stem([q,q+Y*.063+d*.035,q+Y*.16+d*.091],
                     [.009,.026,.002],5,"thatch")


def flowers(leaves,index):
    rand = leaves.rng.uniform
    mat = ("velvet","lacquer","thatch")[index-1]
    for i in range(7):
        d = radial(i*PHI)
        root = d*rand(.05,.31)
        p = root + Y*rand(.26,.55)*(1 if index != 3 else 1.49)+d*.085
        stem([root,root.lerp(p,.58)-d*.045,p],[.011,.009,.006],4,"moss")
        blades(leaves,root,.24,.018,.17,7,"moss")
        axis = (Y+d*rand(.24,1.14)).normalized()
        petals(p,axis,.09,mat,8 if index==1 else 5,.24 if index==1 else .72)
        stem([p,p+axis*.034],[.035,.019],7,"parchment" if index==3 else "thatch")


def reeds(leaves):
    rand = leaves.rng.uniform
    for i in range(9):
        d = radial(i*PHI)
        p = d*rand(.15,.62)
        top = p+Y*rand(.81,1.53)+d*.19
        axis = (top-p).normalized()
        blades(leaves,p,.98,.026,.36,8,"moss")
        stem([p,top+axis*.24],[.015,.006],4,"bamboo")
        stem([top,top+axis*.027,top+axis*.18,top+axis*.21],
             [.02,.036,.031,.012],6,"cedarWood")


def lilypad(leaves):
    for i,r in enumerate((.31,.24,.19,.16,.13)):
        p = radial(i*PHI)*(.28 if i<3 else .56)+Y*(.014*i)
        verts = [p]
        for j in range(17):
            a = PHI*i+tau*j*.056
            verts.append(p+r*(radial(a)+Y*(.06+.043*sin(a*4))))
        c.mesh("Split pad",verts,[(0,j+2,j+1) for j in range(16)],
               "moss", double_sided=True)
        if i < 2:
            petals(p,Y,r*.55,"velvet",9,.48)
            petals(p+Y*.014,Y,r*.37,"velvet",7,.95)
            c.cylinder("Pollen",p+Y*.041,.042,.052,"thatch",8)


def vine(leaves,wall):
    rand = leaves.rng.uniform
    for i in range(5 if wall else 3):
        length = rand(.88,2.14)
        path = []
        for j in range(7):
            p = V(((i-(2 if wall else 1))*.29+sin(j*1.4+i)*.10,
                   2.2-length*j/6,.054*sin(j*.8+i)))
            path.append(p)
            if j%2==0 or wall and j==1:
                leaves.cluster(p,rand(.14,.26)*(1-.056*j),7,"ivy" if wall else "willow")
        stem(path,[.023-j*.003 for j in range(7)],4,"bark")


def mushroom(leaves):
    for i,r in enumerate((.22,.139,.105,.082)):
        p = radial(i*PHI)*(.12 if not i else .29)
        cap = p+Y*r*1.37+radial(i*PHI)*.063
        stem([p,p+Y*r*.48,cap],[r*.38,r*.22,r*.31],8,"parchment")
        c.lathe("Gills",cap,[(-.31*r,.24*r),(-.16*r,.61*r),(0,.95*r)],"velvet",10)
        c.lathe("Toadstool",cap,[(0,r),(.17*r,.97*r),(.57*r,.59*r),(.67*r,.18*r)],
                "lacquer" if i<2 else "cedarWood",10,smooth=True)
        for j in range(4):
            spot = cap+r*(radial(j*PHI)*.53+Y*.55)
            c.mesh("Fleck",[spot+Y*r*.098]+[spot+radial(k*tau/5)*r*.14 for k in range(5)],
                   [(0,(k+1)%5+1,k+1) for k in range(5)],"velvet",smooth=True)


def outcrop(leaves, p, w, h, d, mat, shape="crag", n=6, tilt=0, level=False):
    rand = leaves.rng.uniform
    phase = rand(0,tau)
    rows = {"crag": ((0,.87),(.49,1),(.87,.73),(1,.46)),
            "ledge": ((0,.88),(.78,1),(1,.84)),
            "spire": ((0,1),(.72,.77),(1,.055)),
            "column": ((0,1),(1,.97))}[shape]
    ring = []
    for j in range(n):
        a = phase-j*tau/n
        scale = 1 if shape=="column" else rand(.82,1.16)
        ring.append(V((w*cos(a),0,d*sin(a)))*scale)
    verts = []
    slope = rand(-.21,.21)
    for t,r in rows:
        for offset in ring:
            lift = h*t*(1+(.025 if level else 1)*(slope*offset.x/w+.08*offset.z/d))
            verts.append(p+offset*r+Y*lift+X*(t*tilt))
    # 地层沿断口打磨两段圆角。首次和末次截面之间沿岩壁整圈展开，
    # 省去 Blender 逐面投影在狭窄倒角处的重复 UV 缝。
    bevel = min(.026,max(.01,w*.054))
    rims = []
    for j in range(len(rows)):
        row = verts[j*n:j*n+n]
        rim = []
        for i,v in enumerate(row):
            a,b = row[i-1]-v,row[(i+1)%n]-v
            cut = min(bevel,.27*a.length,.27*b.length)
            a,b = a.normalized()*cut,b.normalized()*cut
            rim.extend([v+a,v+(a+b)*.25,v+b])
        rims.append(rim)
    center = sum(rims[-1],O.copy())/len(rims[-1])
    lip,roll,top = [],[],[]
    for start,v in zip(rims[-2],rims[-1]):
        cut = min(bevel,(center-v).length*.25,(start-v).length*.25)
        a,b = (start-v).normalized()*cut,(center-v).normalized()*cut
        lip.append(v+a)
        roll.append(v+(a+b)*.25)
        top.append(v+b)
    rims[-1:] = [lip,roll,top]
    cols = n*3
    points = [p for rim in rims for p in rim+[rim[0]]]
    faces = [(k,k+1,k+cols+2,k+cols+1) for j in range(len(rims)-1)
             for i in range(cols) for k in [j*(cols+1)+i]]
    faces.extend((tuple(reversed(range(cols))),tuple(range(len(points)-cols-1,len(points)-1))))
    obj = c.mesh("Fracture",points,faces,mat,smooth=True)
    obj["cloth_grid"] = [cols,len(rims)-1]
    mod = obj.modifiers.new("Rock facets","WEIGHTED_NORMAL")
    mod.keep_sharp = True
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def rock(leaves, size):
    # 断面和石缝由几何体表现，表面只铺无砌缝的矿物颗粒。
    r,mat = {"s":(.28,"mortar"),"m":(.58,"ash"),"l":(1.16,"mud")}[size]
    height,width,sides,tilt = {"s":(.73,1.23,6,-.29),"m":(1.32,1,8,.22),
                               "l":(1.67,.89,7,-.48)}[size]
    outcrop(leaves,O,r*width,r*height,r*.81,mat,n=sides,tilt=r*tilt)
    for i in range(2 if size=="s" else 4):
        a = 1.32+i*PHI
        s = r*(.46-.08*i)
        outcrop(leaves,radial(a)*r*.96,s,s*1.13,s*.68,mat,"ledge",5,-.34*s)
    if size=="l":
        leaves.cluster(V((-.81,.37,.58)),.34,9,"ivy")


def cliff(leaves, index):
    # 后墙闭合，前缘断面分块退台，裂隙交替深入不同岩层。
    base,lip = (("ash","moss"),("mud","mortar"),("ash","snow"))[index-1]
    rand = leaves.rng.uniform
    outcrop(leaves,-Z*.4,3.34,3.09,1.45,base,"ledge",8,level=True)
    outcrop(leaves,Y*3-Z*.4,3.19,.32,1.48,lip,"ledge",8)
    for j in range(3):
        x = (j-1)*1.66
        h = rand(1.67,2.24)
        p = V((x,0,rand(.56,.98)))
        outcrop(leaves,p,1.27,h,1.11,base,"ledge",6,-.24)
        outcrop(leaves,p+Y*(h-.26)-Z*.13,1.19,3.49-h,.91,base,"ledge",6,.16,level=True)
        outcrop(leaves,p+Y*3.1-Z*.13,1.22,.31,.94,lip,"ledge",6)
        if index==1:
            leaves.cluster(p+Z*.94+Y*3.11,.41,8,"ivy")
        elif index==2:
            blades(leaves,p+Z*.98+Y*(h-.19),.42,.018,.24,11,"thatch")


def mineral(leaves, ice):
    for i in range(6):
        angle = i*tau/5
        p = radial(angle)*(.53 if i else 0)
        r = .49 if i==0 else leaves.rng.uniform(.22,.35)
        h = 2.79 if i==0 else leaves.rng.uniform(.54,1.98)
        tilt = (.52*cos(angle) if i else .21) if ice else .06
        outcrop(leaves,p,r,h,r,"ice" if ice else "basalt",
                "spire" if ice else "column",6,tilt)
        if ice and i%2==0:
            outcrop(leaves,p+Z*.3,r,.26,r,"frost","ledge",5)


def frame_branch(leaves, dense):
    path = [V((-2,0,0)),V((-.98,.82,.15)),V((.13,.96,0)),V((1,1.61,-.2)),V((2,1.79,0))]
    if not dense:
        stem(path,[.26,.18,.124,.076,.018],9,flutes=.19)
    for j in range(1,5):
        p = path[j]
        q = p+V((-.47,.78,.13))*(-1 if j%2 else 1)
        if not dense:
            stem([p,q],[.064,.014],5)
        for i in range(5 if dense else 2):
            loc = p.lerp(q,i/(4 if dense else 1))
            leaves.cluster(loc,.72 if dense else .52,8 if dense else 10,"oak" if dense else "willow")


def timber(p, size, mat="darkWood"):
    obj = c.box("Joinery",p,size,mat,.016)
    obj.modifiers.new("Weighted highlights","WEIGHTED_NORMAL").keep_sharp = True
    return obj


def fence(leaves):
    for y in (.31,.87):
        timber((0,y,0),(3.76,.124,.089))
    for j in range(7):
        x = (j-3)*.56
        h = 1.1+.08*sin(j*1.6)
        # 切出尖顶，拼缝间透景。
        outline = ((-.093,0),(.093,0),(.093,h),(0,h+.16),(-.093,h))
        points = [(x+u,y,z) for z in (.035,.126) for u,y in outline]
        facets("Picket",points,ring_faces(5,2),"wood",.014)
        if j in (0,1,5,6):
            leaves.cluster(V((x,.43,.16)),.29,7,"ivy")


def eave(leaves):
    c.roof("Glazed edge",(0,.41,0),3.8,1.42,.55,"tile",
           lift=.24,thickness=.115,tiles=8,rows=2,rib=.046)
    timber((0,.22,0),(3.65,.39,.95))
    timber((0,.33,.52),(3.78,.086,.13),"cedarWood")
    for i in range(5):
        x = (i-2)*.82
        p = (x,.21+.21*(x/1.9)**4,.59)
        c.rotate(timber(p,(.128,.129,.56)),.32,X,p)


def models():
    yield "cedar.t2", conifer, (True,False)
    yield "tree.oak", broadleaf, ("oak",)
    yield "tree.pine", conifer, ()
    yield "tree.willow", broadleaf, ("willow",)
    yield "tree.sakura", broadleaf, ("sakura",)
    yield "tree.snowPine", conifer, (False,True)
    yield "tree.giant.sylvane", broadleaf, ("giant",)
    for prefix, build, count in (("bush",bush,4),("grass.tuft",tuft,3),("flowers",flowers,3)):
        for i in range(1,count+1):
            yield f"{prefix}.{i}", build, (i,)
    yield "reeds", reeds, ()
    yield "lilypad", lilypad, ()
    yield "ivy.wall", vine, (True,)
    yield "vine.hang", vine, (False,)
    for size in "sml":
        yield "rock."+size, rock, (size,)
    for i in range(1,4):
        yield f"cliff.{i}", cliff, (i,)
    yield "basaltColumn", mineral, (False,)
    yield "iceShard", mineral, (True,)
    yield "mushroom", mushroom, ()
    yield "frame.branch", frame_branch, (False,)
    yield "frame.leaves", frame_branch, (True,)
    yield "frame.fence", fence, ()
    yield "frame.roofEdge", eave, ()


def fit(leaves, cedar):
    scale = V((1,1,1))
    shift = O
    if cedar:
        pts = leaves.verts+[c.to_three(obj.location+v.co)
                            for obj in bpy.context.scene.objects for v in obj.data.vertices]
        lo,hi = [V(list(map(fn,zip(*pts)))) for fn in (min,max)]
        scale = V([d/(b-a) for d,a,b in zip((20,100,20),lo,hi)])
        shift = -(lo+hi)*scale*V((.5,0,.5))
        for obj in bpy.context.scene.objects:
            # 树冠左右不对称。上部随冠幅居中，根颈保留蓝图的 (0,0,0) 锚点。
            origin = c.to_three(obj.location)
            obj.location = c.to_blender(origin*scale)
            for v in obj.data.vertices:
                local = c.to_three(v.co)
                weight = min(1,max(0,(local.y+origin.y)/22))
                v.co = c.to_blender(local*scale+shift*weight)
            obj.data.update()
    return leaves.emit(scale,shift)


def inspect_glb(path, result, expected, blade_count=0):
    raw = path.read_bytes()
    assert struct.unpack_from("<4sII",raw) == (b"glTF",2,len(raw))
    size,tag = struct.unpack_from("<I4s",raw,12)
    assert tag==b"JSON"
    doc = json.loads(raw[20:20+size])
    buf = memoryview(raw)[28+size:]
    assert struct.unpack_from("<I4s",raw,20+size)==(len(buf),b"BIN\0")
    assert "images" not in doc and len(doc["meshes"])==1

    def read(idx,fmt,component):
        acc = doc["accessors"][idx]
        assert acc["componentType"]==component
        if component==5121:
            assert acc["normalized"]
        view = doc["bufferViews"][acc["bufferView"]]
        off = view["byteOffset"]
        rows = list(struct.iter_unpack("<"+fmt,buf[off:off+view["byteLength"]]))
        assert len(rows)==acc["count"]
        return rows

    count,pts,shades = 0,[],set()
    leaf_points = {(p[0],p[2]):(p[1],n) for p,n in expected.items()}
    assert len(leaf_points)==len(expected)
    seen = set()
    y_shift = None
    min_dot = 1
    assert [m["name"] for m in doc["materials"]]==result["materials"]
    for prim in doc["meshes"][0]["primitives"]:
        mat = doc["materials"][prim["material"]]
        name = mat["name"]
        attr = prim["attributes"]
        pos = read(attr["POSITION"],"3f",5126)
        norms = read(attr["NORMAL"],"3f",5126)
        uv = read(attr["TEXCOORD_0"],"2f",5126)
        col = read(attr["COLOR_0"],"4B",5121)
        indices = read(prim["indices"],"H",5123)
        assert len(pos)==len(norms)==len(uv)==len(col)
        assert len(indices)%3==0 and max(indices)[0]<len(pos)
        if name=="leaf":
            assert mat["doubleSided"] and mat.get("alphaMode","OPAQUE")=="OPAQUE"
            if blade_count:
                # 每片草叶沿折面平滑着色，两段共三个三角面。树冠与藤叶另验球面法线。
                assert not expected and len(indices)==blade_count*9
        for p,n,t,(r,g,b,a) in zip(pos,norms,uv,col):
            assert all(map(isfinite,(*p,*n,*t))) and abs(V(n).length-1)<.0001
            assert r==g==b and a==255
            shades.add(r)
            if name=="leaf" and not blade_count:
                key = p[0],p[2]
                y,ref = leaf_points[key]
                if y_shift is None:
                    y_shift = p[1]-y
                assert abs(p[1]-y-y_shift)<.00002
                min_dot = min(min_dot,ref.dot(V(n)))
                seen.add(key)
        count += len(indices)//3
        pts.extend(pos)
    assert len(seen)==len(expected) and min_dot>.999, (path.name,min_dot)
    assert count==result["triangles"] and len(shades)>1
    assert abs(min(p[1] for p in pts))<1e-5
    dims = [round(max(row)-min(row),5) for row in zip(*pts)]
    assert min(dims)>0
    return dims, hashlib.sha256(raw).hexdigest(), min_dot


def generate(stage):
    assets = {}
    total_cards, total_clusters, min_dot = 0,0,1
    for suffix,build,args in models():
        name = "nature."+suffix
        path = stage/(suffix+".glb")
        seed = int.from_bytes(hashlib.sha256(name.encode()).digest()[:4],"little")
        leaves = Leaves(c.reset(seed))
        build(leaves,*args)
        cedar = suffix=="cedar.t2"
        tree = cedar or suffix.startswith("tree.")
        normals = fit(leaves,cedar)
        limit = 12000 if tree else 3000 if build in (rock,cliff,mineral) else 1500
        result = c.export_glb(path,name=name,ao_samples=20,
                              ao_distance=5.1 if cedar else 1.7 if tree else .49,
                              max_triangles=limit,max_bytes=300000)
        blade_count = (args[0]+1)*BLADES_PER_CLUMP if build==tuft else 0
        dims,sha,dot = inspect_glb(path,result,normals,blade_count)
        min_dot = min(min_dot,dot)
        if cedar:
            assert all(abs(a-b)<.001 for a,b in zip(dims,(20,100,20)))
        if build==tuft:
            assert "leaf" in result["materials"] and "grass" not in result["materials"]
        if build in (rock,cliff):
            assert set(result["materials"]) <= {"ash","mortar","mud","soot","moss","snow","leaf","thatch"}
        entry = dict(file=path.name,part="cedar" if cedar else None,tier=2,variant=None,
                     dimensions=dims,anchor="ground-center",materials=result["materials"],
                     triangles={"lod0":result["triangles"]},lights=[],pivots=[],
                     collider="none",sha256=sha,bytes=result["bytes"],seed=seed)
        if suffix.startswith("frame."):
            entry.update(noPick=True,layer="foreground")
        if tree or build==bush:
            assert leaves.sizes
        if leaves.sizes:
            total_cards += sum(leaves.sizes)
            total_clusters += len(leaves.sizes)
            entry["foliage"] = dict(clusters=len(leaves.sizes),cards=sum(leaves.sizes),
                                    minCards=min(leaves.sizes),maxCards=max(leaves.sizes),
                                    normals="radial")
        assets[name] = entry
        print(f"{name:29} {result['triangles']:5} tris {result['bytes']:7} bytes {dims}",flush=True)
    assert len(assets)==34 and sum(e.get("noPick",False) for e in assets.values())==4
    manifest = dict(version=1,kit="nature",up="+Y",front="+Z",unit="m",assets=assets)
    (stage/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf8",newline="\n")
    total = sum(p.stat().st_size for p in stage.iterdir())
    print(f"{total_clusters} clusters {total_cards} cards minDot={min_dot:.7f} {total} bytes",flush=True)
    assert total<=2500000, f"Nature budget exceeded: {total}"
    return assets



from math import pi
from kit_architecture import regions, verify_regions

WILD = """buttressRoots fernBed strataRidge scree ochreCap gullyKiln fallenLog
faultBand snowApron bankRoots snowCedar fenSnag windTor basaltOrgan seaReef
mossFalls roadRuin mileStele wardLamp fireTent ropeBridge brookBridge"""
WILD_BACKUP = dict(zip(WILD.split(),('nature.'+k for k in """
bush.1 grass.tuft.2 cliff.1 rock.s rock.l cliff.2 rock.m
cliff.3 iceShard reeds tree.snowPine tree.willow rock.l basaltColumn rock.m
cliff.1 cliff.2 rock.m iceShard rock.s frame.fence cliff.1""".split()),strict=True))


def outcrop(a,mat,pos,size,lean=0,n=8,rough=.14):
    """Uneven rings with correlated fractures. The axis follows bedding tilt."""
    x,y,z=pos
    w,h,d=size
    n=max(5,n-3) if a.far else n
    verts=[]
    for i in range(n):
        angle=-tau*i/n
        p=1+rough*sin(i*4.7+z*7+x*2)
        for row,(s,f) in enumerate(((0,1),(.65,.97),(1,.71))):
            u=cos(angle)*w*.5*p*f
            v=sin(angle)*d*.5*p*f
            verts.append((x+u+s*lean*.31,y+h*s*(1+rough*.42*cos(i*3.11+x)+lean*u/w),z+v))
    verts=[verts[i*3+j] for j in ((0,2) if a.far else (0,1,2)) for i in range(n)]
    c.mesh(mat,verts,ring_faces(n,2 if a.far else 3),mat)


def fern(a, x,z,scale):
    """Arching fronds with pairs of pinnae and folded tips."""
    verts,faces=[],[]
    for i in range(6 if a.far else 10):
        theta=i*PHI
        v=radial(theta)
        normal=v.cross(Y)
        def axis(t):
            return V((x,.018,z))+scale*(v*t*(.64+.17*sin(i))+Y*t*(1.56-1.21*t+.19*cos(i)))
        count=4 if a.far else 8
        for j in range(count):
            t=j/count
            p,q=axis(t),axis(t+1/count)
            side=normal*scale*.014
            k=len(verts)
            verts.extend([p-side,p+side,q+side,q-side])
            faces.append((k,k+1,k+2,k+3))
            if not j: continue
            for s in (-1,1):
                span=scale*(1-t)**.54
                tip=p+span*(normal*.14*s+v*.17+Y*.044)
                k=len(verts)
                verts.extend([p,tip,q])
                faces.append((k,k+1,k+2))
    c.mesh('fronds',verts,faces,'leaf',double_sided=True)


def wild(a,k):
    box,rod,turn,disc=a.box,a.rod,a.turn,a.disc
    rnd=a.rng.uniform
    if k=='fernBed':
        for x,z,f in ((0,0,1.17),(-.64,.26,.83),(.71,-.28,.63)):
            fern(a,x,z,f)
        if not a.far:
            for i in range(7):
                x,z=rnd(-.8,.8),rnd(-.3,.3)
                turn('moss',(x,0,z),[(0,.18),(.16,.1),(.23,.03)],6)
    elif k in ('buttressRoots','bankRoots','fenSnag','fallenLog'):
        snag=k=='fenSnag'
        bank=k=='bankRoots'
        log=k=='fallenLog'
        if log:
            rod('bark',(-2.2,.58,-.3),(2.1,.45,.26),.46,12)
            rod('wood',(2.08,.45,.26),(2.14,.45,.27),.41,12)
            rod('wood',(-2.24,.58,-.31),(-2.18,.58,-.3),.38,12)
            for i in range(5):
                x=-1.71+.76*i
                rod('bark',(x,.54,x*.13),(x+.39,rnd(.73,1.23),rnd(-.68,.64)),.125)
                outcrop(a,'moss',(x,.86,x*.13),(.86,.22,.56))
            for x in (-1.66,1.45):
                outcrop(a,'mud',(x,0,x*.13),(.94,.32,.87))
        else:
            h=4.83 if snag else .91 if bank else 2.43
            turn('bark',(0,0,0),[(0,.79),(.29*h,.48),(.77*h,.34),(h,.17 if snag else .29)],11)
            for i in range(8):
                u=radial(i*PHI)
                side=u.cross(Y)
                top=Y*(h*rnd(.32,.82))
                q=u*rnd(.73,1.28)+Y*rnd(.37,.61)
                end=u*rnd(1.41,2.18)+Y*.09+side*rnd(-.35,.35)
                if bank:
                    q.z=abs(q.z)
                    end.z=abs(end.z)
                if k=='buttressRoots':
                    p=[top,q,end,V((end.x,0,end.z)),V((0,0,0))]
                    verts=[v+side*s*.14 for s in (-1,1) for v in p]
                    c.mesh('flare',verts,[(4,3,2,1,0),(5,6,7,8,9)]+
                           [(j,(j+1)%5,(j+1)%5+5,j+5) for j in range(5)],'bark',double_sided=True)
                else:
                    rod('bark',top,q,.15)
                rod('bark',q,end,.09)
                if not a.far:
                    rod('bark',q,end+side*.45,.054)
                if snag:
                    p=Y*(2.23+i*.27)
                    elbow=p+u*rnd(.6,1.42)+Y*.37
                    rod('bark',p,elbow,.13)
                    rod('bark',elbow,elbow+u*.34+Y*rnd(.62,1.58),.069)
                    if not a.far:
                        rod('bark',elbow,elbow+side*.62+Y*.56,.051)
                        c.cloth('lichen',elbow-Y*.37,.41,.82,'moss',folds=2,rows=2)
                elif i%2==0:
                    c.canopy('shoots',q,.53,'leaf',layers=2,cards=4 if a.far else 9,seed=i)
    elif k=='snowCedar':
        turn('bark',(0,0,0),[(0,.48),(.54,.34),(7.1,.091)],10)
        for i in range(6):
            y=1.56+.99*i
            r=2.04-.264*i
            turn('leaf',(0,y+.06,0),[(0,.65*r),(.54,.53*r),(1.18,.05)],9)
            for j in range(7):
                u=radial(j*tau/7+PHI*i)
                p=Y*(y+.35)
                q=u*r+Y*(y+.16*cos(j*5+i))
                side=Y.cross(u)*r*.41
                if not a.far:
                    rod('bark',p,q,.049)
                for mat,lift,extent in (('leaf',0,1),('snow',.18,.87)):
                    if a.far and mat=='leaf' and i%2: continue
                    tip=p.lerp(q,extent)+Y*lift
                    mid=p.lerp(tip,.63)+Y*.23
                    c.mesh('bough',[p+Y*(lift+.68),mid-side,tip,mid+side,mid+Y*.15],
                           [(0,1,4),(1,2,4),(2,3,4),(3,0,4)],mat,double_sided=True)
        turn('snow',(0,6.76,0),[(0,.6),(.63,.32),(1.49,.02)],8)
    elif k in ('strataRidge','faultBand','ochreCap','windTor'):
        cap=k=='ochreCap'
        tor=k=='windTor'
        fault=k=='faultBand'
        count=1 if cap or tor else 6 if fault else 3
        for i in range(count):
            x=(i-(count-1)/2)*(1.45 if fault else 1.82)
            z=.31*sin(i*2)
            tilt=.61 if fault else -.16 if cap else .24
            height=rnd(.72,1.14)
            materials=(['terracotta','brick','sandstone','terracotta','sandstone'] if cap else
                       ['sandstone','weatheredStone','sandstone','weatheredStone','sandstone'] if tor else
                       ['basalt','slate','granite','slate','weatheredStone'])
            for j,mat in enumerate(materials):
                r=([3.6,2.58,2.09,2.45,4.14] if cap else [3.1,2.71,1.74,2.82,3.38] if tor else
                   [2.87,2.68,2.75,2.43,2.16])[j]
                pos=(x+tilt*j*.37,.59*j*height,z)
                outcrop(a,mat,pos,(r,(1.16 if fault else .89)*height,r*.74),tilt,10)
                if tor: x+=.24
        if not a.far:
            for i in range(9):
                outcrop(a,materials[i%4],(rnd(-1,1)*count,0,rnd(.82,1.42)),(.51,.24,.47),.23,6)
    elif k in ('scree','basaltOrgan','seaReef','snowApron','mossFalls'):
        organ=k=='basaltOrgan'
        scree=k=='scree'
        snow=k=='snowApron'
        falls=k=='mossFalls'
        for i in range(21 if scree else 13):
            u=radial(i*PHI)
            x,z=u.x*sqrt(i)*.62,u.z*sqrt(i)*.44
            h=(rnd(.14,.43) if scree else rnd(2.46,4.32)-.12*i if organ else
               1.12-.41*z-.043*i if snow else 2.42-.91*z-.076*i if falls else rnd(.67,1.61))
            h=max(.21,h)
            r=rnd(.25,.72) if scree else 1.06 if organ else 1.58
            if organ:
                turn('basalt' if i%4 else 'obsidian',(x,0,z),[(0,.56),(h-.09,.56),(h,.48)],6)
                if not a.far:
                    disc('slate',(x,h*.81,z),.572,.04,6)
            else:
                mat='granite' if snow else 'weatheredStone' if falls else ['basalt','slate','granite'][i%3]
                outcrop(a,mat,(x,0,z),(r,h,.87*r),.14 if snow else -.45,7)
                if snow or falls:
                    outcrop(a,'snow' if snow else 'moss',(x,.77*h,z),(r,.26*h+.04,r*.84),.14)
                elif not scree:
                    outcrop(a,'moss',(x,.21*h,z),(.99*r,.13,.93*r),-.33)
        if falls:
            for x,h in ((-.6,2.41),(.13,2.58),(.64,1.93)):
                obj=c.trim('cascade',[(0,h,0),(.58,h-.14,0),(1.07,h*.52,0),(1.76,.19,0)],
                       .12,.53,'water')
                c.rotate(obj,-pi/2)
                obj.location+=c.to_blender((x,0,.13))
                outcrop(a,'frost',(x,0,1.94),(.86,.32,.77))
    elif k in ('roadRuin','gullyKiln'):
        kiln=k=='gullyKiln'
        r,h=(1.01,.98) if kiln else (2.13,2.68)
        mat='brick' if kiln else 'weatheredStone'
        if kiln:
            turn('terracotta',(0,0,-.81),[(0,2.08),(.71,1.89),(2,1.57),(2.77,.67),(3.39,.51)])
            disc('soot',(0,3.37,-.81),.47,.1)
            box('soot',(0,.83,1.19),(1.79,1.66,.26))
        else:
            a.mount.update(axis='Z',clearHeight=2.58,clearWidth=3.32)
        z=1.36 if kiln else 0
        for s in (-1,1):
            for j in range(5):
                box(mat,(s*r,(j+.5)*h/5,z),(.68 if j else .84,h/5,.99),.038)
            for j in range(3 if s<0 else 2):
                box(mat,(s*(r+.74),(j+.5)*.41,z),(.81,.41,.85),.047)
            for i in range(5):
                x=s*(r+.48+i*.26)
                outcrop(a,mat,(x,0,.76*sin(i)),(.76,rnd(.34,.71),.61),.35,6)
        c.arch('relic',(0,h,z),2*r,r*.86,.54,.91,mat,steps=5 if a.far else 11)
        for i in range(11):
            t=(i+.5)*pi/11
            pos=(r*cos(t),h+.86*r*sin(t),z)
            if i not in (2,3,9):
                c.rotate(box('terracotta' if kiln else 'granite',pos,(.74,.48*r,.99),.025),t,(0,0,1),pos)
        if not kiln:
            for i in range(5):
                pos=(-r+.52*i,h+.41+.47*sqrt(i*3),z)
                c.canopy('ivy',pos,.56,'leaf',layers=2,cards=5 if a.far else 11,seed=i)
                if not a.far:
                    c.cloth('vine',(pos[0],pos[1]-.69,.54),.23,1.55,'moss',folds=2,rows=3)
    elif k in ('mileStele','wardLamp'):
        lamp=k=='wardLamp'
        turn('granite',(0,0,0),[(0,.72),(.24,.72),(.41,.49),(.54,.49)],8)
        if lamp:
            turn('bronze',(0,.49,0),[(0,.34),(.51,.22),(1.84,.14),(2.18,.34),(2.24,.51)])
            disc('light',(0,3.14,0),.33,.84)
            for i in range(6):
                x,z=.39*cos(i*tau/6),.39*sin(i*tau/6)
                rod('brass',(x,2.71,z),(x,3.59,z),.045)
                if not a.far:
                    rod('copper',(x,2.88,z),(x*1.55,3.37,z*1.55),.035)
            turn('copperPatina',(0,3.53,0),[(0,.67),(.12,.62),(.43,.24),(.87,.04)],8)
            a.light((0,3.1,.32),'#ffc979',1)
        else:
            box('weatheredStone',(0,1.36,0),(.94,1.96,.56),.082)
            box('bronze',(0,2.3,0),(1.11,.14,.72),.021)
            turn('granite',(0,2.36,0),[(0,.59),(.44,.16)],4)
            for s in (-1,1):
                c.trim('rune',[(0,1.12,s*.31),(-.29,1.58,s*.31),(0,2.04,s*.31),(.29,1.58,s*.31),(0,1.12,s*.31)],
                       .069,.064,'brass')
                box('crystal',(0,1.57,s*.31),(.11,.36,.088))
            outcrop(a,'moss',(-.4,0,.22),(.89,.71,.76))
    elif k=='fireTent':
        for s in (-1,1):
            rod('wood',(s*1.61,.05,.52),(0,2.21,.52),.065)
            verts=[(s*x,y,z) for z in (.51,-2.21) for x,y in ((0,2.15),(.91,.82),(1.67,.09))]
            c.mesh('shelter',verts,[(0,1,4,3),(1,2,5,4)],'parchment',double_sided=True)
            c.mesh('flap',[(0,2.13,.54),(s*1.6,.09,.54),(s*.82,.19,.58)],[(0,1,2)],'velvet',double_sided=True)
            for z in (.48,-2.16):
                rod('thatch',(s*.89,.83,z),(s*2.18,.05,z+.15),.029)
                rod('wood',(s*2.18,0,z+.15),(s*2.23,.29,z+.15),.044)
        rod('wood',(0,2.14,.74),(0,2.14,-2.29),.067)
        box('carpet',(0,.06,-.84),(2.86,.12,2.82))
        c.mesh('back',[(-1.62,0,-2.2),(1.62,0,-2.2),(0,2.15,-2.2)],[(0,1,2)],'parchment',double_sided=True)
        for i in range(9):
            x,z=cos(i*tau/9),sin(i*tau/9)
            outcrop(a,'granite',(.68*x,0,2+.68*z),(.44,.28,.42),.15,6)
            if i%2: rod('bark',(.52*x,.09,2+.52*z),(-.51*x,.24,2-.51*z),.102)
            turn('light' if i%2 else 'cinder',(.23*x,.16,2+.23*z),[(0,.17),(.24,.14),(rnd(.49,.95),.012)],6)
        a.light((0,.62,2),'#ff8231',1.1)
    elif k=='brookBridge':
        a.span(6,2.45,1.66,'weatheredStone','darkWood')
    elif k=='ropeBridge':
        for i in range(20):
            box('wood' if i%4 else 'cedarWood',(i*.4-3.8,.22,0),(.389,.16,2.54),.016)
        for s in (-1,1):
            z=s*1.12
            rod('darkWood',(-4,.1,z),(4,.1,z),.1,8)
            for x in (-3.82,3.82):
                rod('bark',(x,0,z),(x,2.14,z),.15,8)
                disc('thatch',(x,1.97,z),.18,.18,8)
            for i in range(12):
                x=(i-6)*3.82/6
                y=1.24+.05*x*x
                rod('thatch',(x,y,z),(x+3.82/6,1.24+.05*(x+3.82/6)**2,z),.055)
                if i: rod('thatch',(x,y,z),(x,.12,z),.033)
        a.mount.update(axis='X',deckY=.3,clearWidth=1.94)
    else:
        raise KeyError(k)


def main():
    if '--check' in sys.argv:
        assets=json.loads((OUT/'manifest.json').read_bytes())['assets']
        assert all(OUT.name+'.'+k in assets for k in WILD.split())
        return verify_regions(OUT,assets)
    if '--regions' in sys.argv:
        return regions(OUT,WILD,wild,WILD_BACKUP)
    OUT.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=OUT) as tmp:
        stage = Path(tmp)
        assets = generate(stage)
        for entry in assets.values():
            filename = entry["file"]
            (stage/filename).replace(OUT/filename)
        (stage/"manifest.json").replace(OUT/"manifest.json")
    for entry in assets.values():
        assert hashlib.sha256((OUT/entry["file"]).read_bytes()).hexdigest()==entry["sha256"]
    print(f"Nature OK: {len(assets)} GLB, Blender {bpy.app.version_string}",flush=True)


    regions(OUT,WILD,wild,WILD_BACKUP)


if __name__=="__main__":
    main()

