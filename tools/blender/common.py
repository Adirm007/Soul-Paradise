"""Soul Paradise 静态环境件。Blender 4.5 LTS --background --python <kit>.py

    from pathlib import Path
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import common as c
    rng = c.reset(seed=42)  # 每件清空场景，返回独立 Random
    c.box("step", (0,.1,0), (2,.2,1), "wetCobble", .025)
    c.arch("lintel", (0,1.8,0), 1.4,.9,.15,.3,"stone", pointed=True)
    c.export_glb(out_dir / "porch.glb", max_triangles=8000)

公开参数全部是 Three.js 米制 XYZ，Y 向上，+Z 朝正面，右手弧度。
原语返回 Blender Object，组合件返回 Object 列表。单件以世界原点为锚，
导出默认仅平移 Y 到脚底线。底面有埋入件时指定 ground=False。
UV 使用 256px 平铺贴图，默认 32px/m。GLB 仅含静态三角形和材质键，
前端用 cityMaterials 替换材质，启用顶点色、双面薄片与重复采样。
"""
import json
from math import atan2, cos, hypot, isfinite, pi, sin, sqrt, tau
from pathlib import Path
import random
import struct
import tempfile

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree


MATERIALS = frozenset("""
stone basalt brick marble tile wood bark leaf copper iron gold glass light paper
velvet water lacquer daylight crystal snow ice frost moss mud slate thatch plaster
soot mortar stainedGlass rust brass bronze sandstone granite cedarWood bamboo
parchment obsidian cinder ash darkWood weatheredStone copperPatina snowRoof wetCobble
""".split())
EXTRA_MATERIALS = frozenset("""
cobble terracotta herringbone checkerMarble wainscot wallpaper carpet shoji grass
ochreCliff rootLoam driftSnow tidalSand fenMud lavaGlass glacier pilgrimSlab
retainAshlar copingStone stairNosing mossJoint wetLine saltCrust sootStreak snowSlush
strataRock lichenRock riverPebble tidalWet iceCrack sandRipple rootBark
slateRoof clayRoofTile cedarShingle zincRoof plasterLime timberFrame boardwalk
washiPanel lacquerRed verdigrisCopper castIron rivetSteel copperPipe frostedGlass stainedAmber
parquet terrazzo ceramicTile glazedTile tatami felt leather brocade linen bookSpines canvas ropeHemp rattan
aldenLoessWall aldenPlinth aldenRoofOchre aldenFloorSun
ashportTarGranite ashportBarnacle ashportRoofZinc ashportFloorDeck
velkIceBrick velkRedLacquer velkRoofSnow velkFloorGrate
kalmorBasaltCol kalmorSlagFoot kalmorRoofIron kalmorFloorPlate
sylvaneCarvedCedar sylvaneMossFoot sylvaneRoofBark sylvaneFloorRing
blackwellShale blackwellDampFoot blackwellRoofSlate blackwellFloorCheck
mornhallCutRock mornhallOreVein mornhallRoofCage mornhallFloorShale
yoimiIshigaki yoimiBlackTile yoimiRedBrick yoimiFloorTatamiEdge
""".split())
ALL_MATERIALS = MATERIALS | EXTRA_MATERIALS
UP = Vector((0, 1, 0))
FRONT = Vector((0, 0, 1))
RIGHT = Vector((1, 0, 0))
UV_SCALE = 32 / 256


def reset(seed=0):
    """仅用于专用无头建模进程。清除旧对象与材质，避免跨件出现 .001 后缀。"""
    if not bpy.app.background:
        raise RuntimeError("Run asset generation in a dedicated --background process")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    units = bpy.context.scene.unit_settings
    units.system, units.length_unit, units.scale_length = 'METRIC', 'METERS', 1.0
    return random.Random(seed)


def to_blender(p):
    x, y, z = p
    return Vector((x, -z, y))


def to_three(p):
    x, y, z = p
    return Vector((x, z, -y))


def material(key):
    if key not in ALL_MATERIALS:
        raise ValueError(f"Unknown cityMaterials key {key!r}")
    return bpy.data.materials.get(key) or bpy.data.materials.new(key)


def bevel(obj, width, segments=2, angle=.52):
    """实际边距（米）。按夹角选择边，重叠保护避免薄板倒角自交。"""
    if width <= 0 or segments < 1:
        raise ValueError("Invalid bevel width or segments")
    mod = obj.modifiers.new('Edge highlights', 'BEVEL')
    mod.width, mod.segments = width, segments
    mod.limit_method, mod.angle_limit = 'ANGLE', angle
    mod.use_clamp_overlap = True
    mod.harden_normals = True
    return obj


_add_bevel = bevel


def mesh(name, verts, faces, mat, bevel=0, segments=2, smooth=False, uv='box',
         *, double_sided=False):
    """自定义逆时针面。对象原点在包围盒中心，uv 可选 box / cylinder（局部 Y 轴）。"""
    slot = material(mat)
    if uv not in ('box', 'cylinder') or bevel < 0:
        raise ValueError(f"{name}: invalid projection or bevel")
    points = [to_blender(v) for v in verts]
    center = Vector([(min(a) + max(a)) / 2 for a in zip(*points)])
    data = bpy.data.meshes.new(name)
    data.from_pydata([v - center for v in points], [], list(faces), shade_flat=not smooth)
    if not data.polygons or data.validate():
        bpy.data.meshes.remove(data)
        raise ValueError(f"{name}: invalid topology")
    data.materials.append(slot)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = center
    obj["projection"] = uv
    obj["two_sided"] = double_sided
    if bevel:
        _add_bevel(obj, bevel, segments)
    return obj


def box(name, center, size, mat, bevel=0, segments=2):
    if min(size) <= 0:
        raise ValueError(f"{name}: dimensions must be positive")
    x, y, z = center
    w, h, d = (s * .5 for s in size)
    verts = [(x+i*w, y+j*h, z+k*d) for k in (-1, 1)
             for i, j in ((-1,-1), (1,-1), (1,1), (-1,1))]
    faces = [(3,2,1,0), (4,5,6,7), (0,1,5,4), (3,7,6,2), (1,2,6,5), (0,4,7,3)]
    return mesh(name, verts, faces, mat, bevel, segments)


def lathe(name, center, profile, mat, sides=16, bevel=0, *, smooth=False):
    """绕 Y 旋转的车制轮廓。profile 从下到上列出 (高度偏移, 半径)，两端封口。"""
    if len(profile) < 2 or sides < 3 or any(r <= 0 for _, r in profile):
        raise ValueError(f"{name}: invalid lathe profile")
    x, y, z = center
    verts = [(x+r*cos(i*tau/sides), y+h, z-r*sin(i*tau/sides))
             for h, r in profile for i in range(sides)]
    faces = [tuple(reversed(range(sides))), tuple(range(len(verts)-sides, len(verts)))]
    for row in range(len(profile)-1):
        for i in range(sides):
            a, b = row*sides+i, row*sides+(i+1)%sides
            faces.append((a,b,b+sides,a+sides))
    obj = mesh(name, verts, faces, mat, bevel, smooth=smooth, uv='cylinder')
    # 奇数边形的包围盒中心偏离旋转轴，重定位局部轴心。
    origin = to_blender(center)
    obj.data.transform(Matrix.Translation(obj.location - origin))
    obj.location = origin
    if smooth:
        for p in obj.data.polygons[:2]:
            p.use_smooth = False
    return obj


def cylinder(name, center, radius, height, mat, sides=16, bevel=0, *, smooth=False):
    if height <= 0:
        raise ValueError(f"{name}: nonpositive height")
    return lathe(name, center, [(-height/2,radius),(height/2,radius)],
                 mat, sides, bevel, smooth=smooth)


def beam(name, start, end, radius, mat, sides=8, bevel=0):
    """两锚点间的圆杆。适用于斜撑、绳索、灯架和树枝。"""
    delta = Vector(end) - Vector(start)
    obj = cylinder(name, (Vector(start)+Vector(end))*.5, radius, delta.length,
                   mat, sides, bevel)
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = to_blender(UP).rotation_difference(to_blender(delta))
    return obj


def rotate(objects, angle, axis=(0,1,0), pivot=(0,0,0)):
    """绕世界锚点旋转整个组合件。"""
    t = Matrix.Translation(to_blender(pivot))
    m = t @ Matrix.Rotation(angle, 4, to_blender(axis)) @ t.inverted()
    bpy.context.view_layer.update()
    for obj in ([objects] if isinstance(objects, bpy.types.Object) else objects):
        obj.matrix_world = m @ obj.matrix_world
    return objects


def trim(name, path, width, depth, mat, bevel=0):
    """沿 XY 路径放样矩形压条，厚度朝 Z，拼角使用等距交点。"""
    pts = [Vector(p) for p in path]
    tangents = [(b-a).normalized() for a,b in zip(pts, pts[1:])]
    if not tangents or min(width,depth) <= 0 or any(t.length < .99 or abs(t.z) > 1e-5
                                                   for t in tangents):
        raise ValueError(f"{name}: expected nonzero segments at constant Z")
    verts, faces = [], [(3,2,1,0)]
    for i,p in enumerate(pts):
        a, b = tangents[max(0,i-1)], tangents[min(i,len(tangents)-1)]
        lateral = FRONT.cross((a+b).normalized())
        if lateral.dot(FRONT.cross(a)) < .2:
            raise ValueError(f"{name}: excessively sharp miter")
        half = lateral * (.5*width / lateral.dot(FRONT.cross(a)))
        verts.extend(p + half*s + FRONT*(t*.5*depth)
                     for s,t in ((-1,-1),(1,-1),(1,1),(-1,1)))
        if i:
            for j in range(4):
                u,v = 4*(i-1)+j, 4*(i-1)+(j+1)%4
                faces.append((u,v,v+4,u+4))
    faces.append(tuple(range(len(verts)-4,len(verts))))
    return mesh(name, verts, faces, mat, bevel)


def arch(name, center, span, rise, width, depth, mat='stone', *,
         pointed=False, steps=12, bevel=0):
    """center 为两起拱点中点，span 为中心线跨度。尖拱由两段相切于竖柱的圆弧构成。"""
    x,y,z = center
    half = span*.5
    if steps < 2 or min(half,rise) <= width*.5:
        raise ValueError(f"{name}: invalid arch")
    if pointed:
        if rise <= half:
            raise ValueError("Pointed arch requires rise > half span")
        radius = (half**2 + rise**2)/(2*half)
        sweep = atan2(rise, radius-half)
        side = [(radius*(1-cos(sweep*i/steps))-half, radius*sin(sweep*i/steps))
                for i in range(steps+1)]
    else:
        side = [(-half*cos(pi*i/(2*steps)), rise*sin(pi*i/(2*steps)))
                for i in range(steps+1)]
    arc = side + [(-u,v) for u,v in reversed(side[:-1])]
    return trim(name, [(x+u,y+v,z) for u,v in arc], width, depth, mat, bevel)


def _grid(cols, rows):
    return [(a,a+1,a+cols+2,a+cols+1)
            for j in range(rows) for i in range(cols) for a in [j*(cols+1)+i]]


def roof(name, center, width, depth, rise, mat='tile', *, lift=.23, thickness=.10,
         tiles=16, rows=6, rib=.035):
    """双坡曲瓦顶。center 位于檐口基线中心，升高两端翼角，圆瓦垄沿坡下行。"""
    if min(width,depth,rise,thickness) <= 0 or tiles < 1 or rows < 2:
        raise ValueError(f"{name}: invalid roof")
    cols = tiles*4
    verts = []
    for j in range(2*rows+1):
        t = (j-rows)/rows
        for i in range(cols+1):
            s = 2*i/cols-1
            h = rise*(1-abs(t))**1.55 + lift*s**4*t**2
            h += rib*(.5+.5*cos(pi*i/2))**2
            verts.append(Vector(center)+Vector((width*.5*s, h, -depth*.5*t)))
    n = len(verts)
    verts.extend([v-UP*thickness for v in verts])
    faces = _grid(cols, rows*2)
    faces.extend([tuple(v+n for v in reversed(f)) for f in faces])
    last = 2*rows*(cols+1)
    rim = (list(range(cols)) + list(range(cols,n-1,cols+1))
           + list(range(n-1,last,-1)) + list(range(last,0,-cols-1)))
    for a,b in zip(rim,rim[1:]+rim[:1]):
        faces.append((b,a,a+n,b+n))
    obj = mesh(name, verts, faces, mat)
    obj["roof_grid"] = [cols, 2*rows]
    return obj


def lattice(name, center, width, height, depth, mat='wood', *, cols=3, rows=4,
            bar=.035, bevel=.004):
    """窗棂，竖框压住横档，格心可以另叠纸面或彩璃。"""
    x,y,z = center
    if min(cols,rows) < 1 or min(width/(cols+1),height/(rows+1)) <= bar:
        raise ValueError(f"{name}: invalid lattice")
    pieces = []
    for i in range(cols+1):
        u = (width-bar)*(i/cols-.5)
        pieces.append(box(name+".stile", (x+u,y,z), (bar,height,depth), mat, bevel, 1))
    for j in range(rows+1):
        v = (height-bar)*(j/rows-.5)
        pieces.append(box(name+".rail", (x,y+v,z), (width-2*bar,bar,depth*.8), mat, bevel, 1))
    return pieces


def railing(name, base, width, height, mat='stone', *, count=6, radius=.055):
    """X 向贯通扶手与底座，两端方柱、中间车制鱼腹栏杆。"""
    x,y,z = base
    r = radius
    if min(width, height) <= 4*r or r <= 0 or count < 1:
        raise ValueError(f"{name}: invalid railing")
    parts = [box(name+".rail", (x,y+h,z), (width,r*1.6,r*3.6), mat, r*.22, 1)
             for h in (.8*r,height-.8*r)]
    length = height-3.2*r
    profile = [(a*length, b*r) for a,b in
               ((0,1),(.1,1),(.17,.58),(.31,.95),(.44,.9),(.7,.46),(.84,.48),(.92,1),(1,1))]
    for i in range(count+2):
        u = x+(width-3*r)*(i/(count+1)-.5)
        if i in (0,count+1):
            parts.append(box(name+".post", (u,y+height/2,z), (3*r,length,3*r), mat, .16*r))
        else:
            parts.append(lathe(name+".spindle", (u,y+1.6*r,z), profile, mat, 8))
    return parts


def cloth(name, center, width, height, mat='velvet', *, folds=6, amplitude=.07,
          sag=.1, rows=5):
    """双面帷幔，顶部悬挂弧、中段松垂、下摆细褶。"""
    if folds < 1 or rows < 1 or min(width,height) <= 0:
        raise ValueError(f"{name}: invalid drape")
    verts = []
    cols = folds*6
    for j in range(rows+1):
        v = j/rows
        for i in range(cols+1):
            u = i/cols
            phase = u*folds*tau + .36*cos(u*pi)*v
            x = width*(u-.5)*(1-.08*v)
            y = height*(v-.5)-sag*sin(pi*u)**2 + .18*amplitude*cos(phase)*(1-v)
            z = amplitude*(sin(phase)+.2*sin(2*phase)+sin(pi*v))
            verts.append(Vector(center)+Vector((x,y,z)))
    obj = mesh(name, verts, _grid(cols, rows), mat, smooth=True, double_sided=True)
    obj["cloth_grid"] = [cols, rows]
    return obj


def canopy(name, center, radius, mat='leaf', *, layers=4, cards=14, seed=0):
    """多圈错层叶簇。每张卡片含微折中脉和收尖轮廓，无透明贴图也能表现叶缘。"""
    if layers < 1 or cards < 3 or radius <= 0:
        raise ValueError(f"{name}: invalid canopy")
    rng = random.Random(seed)
    verts, faces = [], []
    for layer in range(layers):
        t = (layer+.5)/layers
        for i in range(cards):
            angle = (i+layer*.382+rng.uniform(-.22,.22))*tau/cards
            out = Vector((cos(angle),0,sin(angle)))
            side = out.cross(UP)
            root = Vector(center)+radius*(out*(.41*(1-t)) + UP*(1.18*t-.63))
            tip = root + radius*(out*(.68-.31*t) + UP*(.82*t-.38+rng.uniform(-.15,.15)))
            mid = root.lerp(tip,.47) + UP*(.1*radius)
            wing = radius*(side*rng.uniform(.13,.25) + UP*rng.uniform(-.085,.085))
            k = len(verts)
            verts.extend([root, mid+wing, tip, mid-wing, mid+UP*(.045*radius)])
            faces.extend((k+j,k+(j+1)%4,k+4) for j in range(4))
    return mesh(name, verts, faces, mat, smooth=True, double_sided=True)


def box_uv(points, normal, scale=UV_SCALE):
    """单个平面的正交基。斜墙和坡屋面沿实际面长计量，glTF V 朝下。"""
    n = Vector(normal).normalized()
    anchor = -FRONT if abs(n.y) > .85 else UP
    right = anchor.cross(n).normalized()
    down = right.cross(n)
    return [(p.dot(right)*scale, p.dot(down)*scale) for p in points]


def cylinder_uv(points, radius, scale=UV_SCALE):
    """局部 Y 轴柱面。逐面拆开背部接缝，圆周和高度均按米计。"""
    angles = [atan2(p.x,p.z) for p in points]
    base = angles[0]
    return [((base + (a-base+pi)%tau - pi)*radius*scale, -p.y*scale)
            for p,a in zip(points,angles)]


def _grid_uv(points, cols, rows, scale):
    """取各行列的平均实际弧长累加，让折叠处的花纹连续。"""
    stride = cols+1
    u, v = [0.0], [0.0]
    for i in range(cols):
        length = sum((points[k+1]-points[k]).length
                     for k in range(i, stride*(rows+1), stride))
        u.append(u[-1]+length*scale/(rows+1))
    for j in range(rows):
        length = sum((points[k+stride]-points[k]).length
                     for k in range(j*stride,(j+1)*stride))
        v.append(v[-1]+length*scale/stride)
    return u,v


def _evaluated(obj, depsgraph, positions, batches, two_sided, scale):
    source = obj.evaluated_get(depsgraph)
    data = source.to_mesh()
    try:
        transform = source.matrix_world
        rotation = transform.to_3x3().inverted().transposed()
        flipped = transform.to_3x3().determinant() < 0
        offset = len(positions)
        positions.extend(to_three(transform @ v.co) for v in data.vertices)
        if not data.polygons:
            raise ValueError(f"{obj.name}: empty mesh")
        # 在修饰器求值后展开，避免倒角和端盖继承零面积 UV。
        local = None
        if obj.get("projection") == "cylinder":
            stretch = transform.to_scale()
            if abs(stretch.x-stretch.y) > 1e-4:
                raise ValueError(f"{obj.name}: cylinder needs equal radial scale")
            local = [to_three(v.co*stretch) for v in data.vertices]
            radius = max(hypot(p.x,p.z) for p in local)
        roof_grid = obj.get("roof_grid")
        grid = roof_grid or obj.get("cloth_grid")
        # 规则曲面按整片展开，封边与拓扑已被修改的部件按各面投影。
        grid_faces = 0
        if grid and not obj.modifiers:
            cols,rows = grid
            u,v = _grid_uv(positions[offset:],cols,rows,scale)
            grid_faces = cols*rows*(2 if roof_grid else 1)
        uv = [None]*len(data.loops)
        for face in data.polygons:
            if face.index < grid_faces:
                back = roof_grid and face.index % (cols*rows) >= cols*rows//2
                # 前后坡都从屋脊向檐口排瓦。仅在脊线处分开两张 UV 岛。
                coords = []
                for index in face.vertices:
                    j,i = divmod(index % ((cols+1)*(rows+1)),cols+1)
                    if roof_grid:
                        coords.append((-u[i] if back else u[i], abs(v[j]-v[rows//2])))
                    else:
                        coords.append((u[i],-v[j]))
            elif local and abs(face.normal.z) < .5:
                coords = cylinder_uv([local[i] for i in face.vertices], radius, scale)
            else:
                coords = box_uv([positions[offset+i] for i in face.vertices],
                                to_three(rotation @ face.normal), scale)
            for index,value in zip(face.loop_indices,coords):
                uv[index] = value
        corners = [(offset+loop.vertex_index,
                    to_three(rotation @ normal.vector).normalized(), coord)
                   for loop,normal,coord in zip(data.loops,data.corner_normals,uv)]
        for tri in data.loop_triangles:
            key = data.materials[tri.material_index].name
            if key not in ALL_MATERIALS:
                raise ValueError(f"{obj.name}: unknown cityMaterials key {key}")
            if obj.get("two_sided"):
                two_sided.add(key)
            indices = tri.loops[::-1] if flipped else tri.loops
            if tri.area > 1e-12:
                batches.setdefault(key, []).append(tuple(corners[i] for i in indices))
    finally:
        source.to_mesh_clear()


def _hemisphere(samples):
    # 等面积圆盘提升到单位半球，按余弦加权。固定序列保证重新烘焙一致。
    directions = []
    for i in range(samples):
        r = sqrt((i+.5)/samples)
        a = i*2.399963229728653
        directions.append((r*cos(a), r*sin(a), sqrt(1-r*r)))
    return directions


def bake_ao(positions, batches, samples=16, distance=.65, strength=.68, *, floor=True):
    """全件共享 BVH，对每个位置和分裂法线烘焙线性灰度；虚拟地面仅参与遮蔽。"""
    if samples < 1 or distance <= 0 or not 0 <= strength <= 1:
        raise ValueError("Invalid AO settings")
    indices = [tuple(c[0] for c in tri) for group in batches.values() for tri in group]
    tree = BVHTree.FromPolygons(positions, indices, all_triangles=True)
    directions = _hemisphere(samples)
    bias = max(.00005, distance*.0006)
    colors = {}
    for group in batches.values():
        for tri in group:
            for index,n,_ in tri:
                key = (index,tuple(n))
                if key in colors:
                    continue
                origin = positions[index]+n*bias
                tangent = (UP if abs(n.y)<.9 else FRONT).cross(n).normalized()
                bitangent = n.cross(tangent)
                occlusion = 0
                for u,v,w in directions:
                    ray = tangent*u+bitangent*v+n*w
                    hit = tree.ray_cast(origin,ray,distance)[3]
                    d = distance if hit is None else hit
                    if floor and ray.y < -1e-5:
                        d = min(d, max(0,origin.y)/-ray.y)
                    occlusion += (1-d/distance)**2
                colors[key] = round(255*(1-strength*occlusion/samples))
    return colors


class _GLB:
    """仅写前端需要的 glTF 2.0 子集，无 Blender 场景、贴图或额外扩展。"""

    def __init__(self, name):
        self.binary = bytearray()
        self.doc = {
            "asset": {"version":"2.0", "generator":"Soul Paradise / Blender"},
            "scene": 0, "scenes": [{"nodes":[0]}], "nodes": [{"name":name,"mesh":0}],
            "meshes": [{"name":name,"primitives":[]}], "materials": [],
            "bufferViews": [], "accessors": []
        }

    def accessor(self, rows, fmt, kind, **properties):
        # 4 字节对齐。索引可用 ushort 时不升成 uint。
        self.binary.extend(bytes(-len(self.binary)%4))
        start = len(self.binary)
        pack = struct.Struct('<'+fmt).pack
        for row in rows:
            self.binary.extend(pack(*row))
        views = self.doc["bufferViews"]
        accessors = self.doc["accessors"]
        views.append(dict(buffer=0, byteOffset=start, byteLength=len(self.binary)-start,
                          target=34963 if kind=="SCALAR" else 34962))
        component = {"B":5121,"H":5123,"I":5125,"f":5126}[fmt[-1]]
        accessors.append(dict(bufferView=len(views)-1, componentType=component,
                              count=len(rows), type=kind, **properties))
        return len(accessors)-1

    def primitive(self, mat, triangles, positions, colors, two_sided):
        lookup, points, normals, uvs, shades, indices = {}, [], [], [], [], []
        for tri in triangles:
            for i,n,uv in tri:
                normal = tuple(n)
                shade = colors[i,normal]
                p = tuple(positions[i])
                # 相同位置仅在硬边、UV 缝或 AO 不同时拆点。
                key = p,normal,uv,shade
                if key not in lookup:
                    if n.length_squared < .99 or not all(map(isfinite, (*p,*normal,*uv))):
                        raise ValueError(f"{mat}: invalid normal, position or UV")
                    lookup[key] = len(points)
                    points.append(p)
                    normals.append(normal)
                    uvs.append(uv)
                    shades.append((shade,shade,shade,255))
                indices.append((lookup[key],))
        attrs = {
            "POSITION": self.accessor(points,"3f","VEC3",min=list(map(min,zip(*points))),
                                      max=list(map(max,zip(*points)))),
            "NORMAL": self.accessor(normals,"3f","VEC3"),
            "TEXCOORD_0": self.accessor(uvs,"2f","VEC2"),
            "COLOR_0": self.accessor(shades,"4B","VEC4",normalized=True)
        }
        index = self.accessor(indices,"H" if len(points)<65536 else "I","SCALAR")
        self.doc["materials"].append(dict(name=mat, doubleSided=two_sided))
        self.doc["meshes"][0]["primitives"].append(dict(attributes=attrs, indices=index,
                                                        material=len(self.doc["materials"])-1))

    def encode(self):
        self.doc["buffers"] = [{"byteLength":len(self.binary)}]
        self.binary.extend(bytes(-len(self.binary)%4))
        meta = json.dumps(self.doc, separators=(',',':'), allow_nan=False).encode()
        meta += b' '*(-len(meta)%4)
        total = 28+len(meta)+len(self.binary)
        return (struct.pack("<4sIII4s", b'glTF',2,total,len(meta),b'JSON') + meta
                + struct.pack("<I4s",len(self.binary),b'BIN\0') + self.binary)


def export_glb(path, ground=True, *, objects=None, name=None, uv_scale=UV_SCALE,
               ao_samples=16, ao_distance=.65, ao_strength=.68,
               max_triangles=60000, max_bytes=4*1024*1024):
    """求值、贴地、几何 AO、按材质合并并原子写入。返回三角数、字节数、材质及包围盒。
    objects 默认取当前场景全部网格；传入列表可单独导出子件。预算超限保留旧文件。
    """
    path = Path(path).resolve()
    if path.suffix.lower() != '.glb' or uv_scale <= 0:
        raise ValueError("Expected .glb path and positive UV scale")
    depsgraph = bpy.context.evaluated_depsgraph_get()
    positions, batches, two_sided = [], {}, set()
    objects = bpy.context.scene.objects if objects is None else objects
    for obj in sorted(objects, key=lambda o: o.name):
        if obj.type == 'MESH':
            _evaluated(obj, depsgraph, positions, batches, two_sided, uv_scale)
    count = sum(map(len,batches.values()))
    if not count or count > max_triangles:
        raise ValueError(f"{path.stem}: {count} triangles outside 1..{max_triangles}")
    if ground:
        bottom = min(p.y for p in positions)
        for p in positions:
            p.y -= bottom
    colors = bake_ao(positions,batches,ao_samples,ao_distance,ao_strength,floor=ground)
    glb = _GLB(name or path.stem)
    for mat,triangles in sorted(batches.items()):
        glb.primitive(mat,triangles,positions,colors,mat in two_sided)
    binary = glb.encode()
    if len(binary) > max_bytes:
        raise ValueError(f"{path.stem}: {len(binary)} bytes exceed {max_bytes}")
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        staging = Path(tmp.name)
    try:
        staging.write_bytes(binary)
        staging.replace(path)
    finally:
        staging.unlink(missing_ok=True)
    return dict(triangles=count, bytes=len(binary), materials=sorted(batches),
                bounds=[list(map(min,zip(*positions))),list(map(max,zip(*positions)))])

