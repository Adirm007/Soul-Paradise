"""在 tools/blender 下运行 blender --background --python smoke_test.py。
所有导出放在临时目录内，异常同样清理。无需启动前端或读游戏存档。
"""
from pathlib import Path
from math import dist, isclose, isfinite, tau
import json
import os
import re
import struct
import sys
from tempfile import TemporaryDirectory
import traceback
from collections import Counter

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import common as c


def build():
    rng = c.reset(17)
    units = bpy.context.scene.unit_settings
    assert units.system == 'METRIC' and units.scale_length == 1
    assert not bpy.context.scene.objects
    # 故意埋入半米，以实际导出坐标检验轴变换和全件贴地。
    c.box('plinth', (0,-.25,0), (4,.5,3), 'wetCobble')
    c.box('wall', (0,1.4,-.7), (3.2,2.8,.3), 'stone', .04)
    c.box('recess', (0,1.35,-.5), (1.4,2,.1), 'paper', .015)
    c.lattice('window', (0,1.35,-.4), 1.4,2,.12, 'lacquer')
    c.arch('ogive', (0,1.55,-.32), 1.5,1.14,.13,.3, 'brass', pointed=True, bevel=.008)
    c.arch('voussoir', (0,1.55,-.29), 1.26,.63,.07,.3, 'gold')
    c.roof('eave', (0,2.83,-.3), 3.8,2,.8, tiles=10)
    c.railing('baluster', (0,0,1.29), 3,.78, count=4)
    c.cloth('drape', (-1.1,1.65,-.05), .48,1.7, folds=3)
    c.beam('brace', (1,1.9,-.5), (1,2.85,.5), .055,'wood')
    c.canopy('spray', (1.65,1.35,.68), .55, seed=rng.randrange(1000))
    c.cylinder('post', (1.65,.58,.68), .12,1.16,'bark', sides=16)
    cap = c.box('cap', (0,1,1.25), (.19,.15,.19), 'light', .016, 1)
    c.rotate(cap, .3, pivot=(0,1,1.25))
    c.cylinder('socket', (0,.85,1.25), .105,.17,'iron', bevel=.007, smooth=True)


def decode(raw):
    magic, version, size, m, tag = struct.unpack_from('<4sIII4s', raw)
    assert (magic,version,size,tag) == (b'glTF',2,len(raw),b'JSON')
    doc = json.loads(raw[20:20+m])
    n,tag = struct.unpack_from('<I4s',raw,20+m)
    assert tag == b'BIN\0' and n%4 == m%4 == 0 and n+m+28 == size
    assert 0 <= n-doc['buffers'][0]['byteLength'] <= 3
    binary = memoryview(raw)[28+m:]

    def read(index):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        start = view['byteOffset']
        end = start+view['byteLength']
        assert start%4 == 0 and end <= doc['buffers'][0]['byteLength']
        width = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        fmt = {5121:'B',5123:'H',5125:'I',5126:'f'}[a['componentType']]
        rows = list(struct.iter_unpack('<'+str(width)+fmt, binary[start:end]))
        assert len(rows) == a['count']
        assert all(isfinite(v) for row in rows for v in row)
        return rows

    return doc,read


def check(raw, stats):
    doc,read = decode(raw)
    assert len(doc['meshes']) == len(doc['nodes']) == 1
    names = [m['name'] for m in doc['materials']]
    assert names == stats['materials'] and set(names) == set(
        'wetCobble stone paper lacquer brass gold tile velvet wood leaf bark light iron'.split())
    primitives = doc['meshes'][0]['primitives']
    assert len(names) == len(primitives)
    count, shades = 0, set()
    for primitive in primitives:
        key = names[primitive['material']]
        attrs = primitive['attributes']
        points,normals,uv,colors = [read(attrs[a]) for a in
                                   ('POSITION','NORMAL','TEXCOORD_0','COLOR_0')]
        assert len(points) == len(uv) == len(colors) == len(normals)
        assert doc['accessors'][attrs['COLOR_0']]['normalized']
        assert all(r==g==b and a==255 and 0<r<=255 for r,g,b,a in colors)
        assert all(isclose(Vector(n).length,1,abs_tol=1e-5) for n in normals)
        assert min(y for _,y,_ in points) >= 0
        shades.update(c[0] for c in colors)
        indices = [i for i, in read(primitive['indices'])]
        assert len(indices)%3 == 0 and max(indices) < len(points)
        count += len(indices)//3
        if key == 'wetCobble':
            assert list(map(min,zip(*points))) == [-2,0,-1.5]
            assert list(map(max,zip(*points))) == [2,.5,1.5]
            for i in range(0,len(indices),3):
                a,b,d = indices[i:i+3]
                for j,k in ((a,b),(b,d),(a,d)):
                    assert isclose(dist(uv[j],uv[k])*256,dist(points[j],points[k])*32)
                p,q,r = map(Vector,(points[a],points[b],points[d]))
                assert (q-p).cross(r-p).normalized().dot(Vector(normals[a])) > .999
            top = [colors[i][0] for i,n in enumerate(normals) if n[1] > .99]
            bottom = [colors[i][0] for i,n in enumerate(normals) if n[1] < -.99]
            assert max(bottom) < min(top)
        if key == 'light':
            assert min(z for _,_,z in points) > 1
        if key == 'bark':
            side = [uv[i] for i,n in enumerate(normals) if abs(n[1]) < .1]
            du,dv = [max(a)-min(a) for a in zip(*side)]
            assert isclose(du*8, tau*.12, abs_tol=1e-5)
            assert isclose(dv*8, 1.16, abs_tol=1e-5)
        if key in ('velvet','leaf'):
            assert doc['materials'][primitive['material']]['doubleSided']
        if key == 'velvet':
            # 折褶处不拆 UV，每个格点只对应一对坐标。
            assert len(set(uv)) == len(set(points)) == (3*6+1)*(5+1)
        if key == 'tile':
            # 脊线两坡同高，瓦檐封边完整。按坐标合并硬边拆点后每条边恰好用两次。
            edges = Counter()
            for i in range(0,len(indices),3):
                a,b,d = (points[j] for j in indices[i:i+3])
                edges.update(tuple(sorted(pair)) for pair in ((a,b),(b,d),(d,a)))
            assert set(edges.values()) == {2}
            assert sum(v==0 for _,v in set(uv)) >= 2*10*4+1
        if key == 'paper':
            assert min(v[0] for v in colors) < 240, 'Window recess missing AO'
    assert 400 < count == stats['triangles'] < 12000
    assert len(raw) == stats['bytes'] < 1000000
    assert len(shades) > 12 and min(shades)<150 and max(shades)==255
    return len(shades)


def main():
    js = HERE.parents[1]/'web/world/scene-assets/city-kit-base.js'
    table = js.read_text(encoding='utf-8').split('const materials=',1)[1].split('};',1)[0]
    keys = set(re.findall(r'\b(\w+)\s*:\s*\[\s*0x',table))
    assert len(keys)==46 and keys==c.MATERIALS, keys.symmetric_difference(c.MATERIALS)
    with TemporaryDirectory(prefix='sp-glb-') as folder:
        path = Path(folder)/'porch.glb'
        build()
        stats = c.export_glb(path)
        raw = path.read_bytes()
        shades = check(raw, stats)
        # 重新独立建模并比较整个文件，同时检查预算失败不会覆盖原件。
        build()
        c.export_glb(path)
        assert path.read_bytes() == raw, "Non-deterministic export"
        try:
            c.export_glb(path,max_triangles=5)
        except ValueError as err:
            assert 'triangles' in str(err)
        else:
            raise AssertionError("Missing triangle budget")
        assert path.read_bytes()==raw
        c.reset()
        result = bpy.ops.import_scene.gltf(filepath=str(path))
        assert result == {'FINISHED'}
        obj, = [o for o in bpy.context.scene.objects if o.type=='MESH']
        assert len(obj.data.polygons)==stats['triangles']
        assert obj.data.uv_layers and obj.data.color_attributes
        assert set(m.name for m in obj.data.materials)==set(stats['materials'])
    assert not Path(folder).exists()
    print('B0 PASS',bpy.app.version_string,stats,'AO levels',shades,
          'deterministic, reimported, temp removed',flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        # Blender 默认会吞掉脚本异常并返回 0。即使未指定 --python-exit-code 也让 CI 失败。
        traceback.print_exc()
        sys.stderr.flush()
        os._exit(1)

