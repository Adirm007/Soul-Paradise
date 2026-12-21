"""Blender 4.5, factory startup. Bake pixel centres once, independent of costumes."""
import json
import math
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent
data = json.loads(subprocess.check_output(['node', str(ROOT/'source.mjs')]))
scene = bpy.context.scene
scene.render.resolution_x = scene.render.resolution_y = 64
scene.render.resolution_percentage = 100
cam = bpy.data.objects.new("Paper camera", bpy.data.cameras.new('Orthographic 1u/px'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 64
cam.data.clip_end = 250
projection = cam.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=64, y=64)


def bend(a, b, length, pole):
    """Equal links. Compress depth before lengthening reach on a lunge."""
    line = b - a
    axis = line.normalized()
    normal = pole - axis*axis.dot(pole)
    bulge = math.sqrt(max(0, length**2 - line.length_squared*.25))
    return a.lerp(b, .5) + normal.normalized() * bulge


def pose(face, slot, p):
    chest, nod, wind, sr, sl, lr, ll, _, _, _, _, lean, _ = data['poses'][slot]
    s, side, hand = p['scale'], p['side'], p['hand']
    toward = 1 if face == 0 else -1 if face == 2 else 0
    # Coordinates in the actor's local plane, +Y behind them, +Z up.
    view = Matrix.Rotation(-math.pi*face/2, 4, 'Z') @ Matrix.Translation((0,-100,28)) @ Matrix.Rotation(math.pi/2, 4,'X')
    cam.matrix_world = view
    m = projection @ view.inverted()

    def pixel(v):
        q = m @ v.to_4d()
        return [round(32*(1+q.x)), round(32*(1-q.y))]

    def local(x, forward, y):
        return Vector((x*s, -forward*s, (60-y)*s))

    def unproject(pt, depth):
        return view @ Vector((pt[0]-32, 32-pt[1], -100+depth))

    # Final collapse uses hand-painted prone contacts, not increasingly short limbs.
    sink = max(0, chest-2)
    hip = local(0, lean*.24, 44+sink*.72)
    shoulder = local(0, lean*.82, 34+chest)
    head = local(0, lean, 24+nod+(.6 if toward==1 and lean>3 else 0))
    joints = {'hip':hip, 'collar':shoulder, 'head':head}
    for k, x, step, lift, grip in [('R',-1,sr,lr,p['grip']),('L',1,sl,ll,p['off'])]:
        reach = data['poses'][slot][7 if k=='R' else 9]
        sh = shoulder+local(x*5, 0, 60)
        # Unproject the exact atlas contact into the plane of each hand.
        depth = -x*side*5 if side else toward*max(-4,min(6,reach*.63))
        wrist = unproject(grip, depth*s)
        elbow = bend(sh,wrist,5.95*s,Vector((x*.9, .8, -.45)))
        root = hip+local(x*2.7, 0, 60)
        stride = step*1.4
        if slot<10 or 46<=slot<50:
            stride = x*3.6
        if p['rung']:
            stride += x*1.5
        up = max(lift*1.25, 0)
        if not side and (10<=slot<38 or 60<=slot<76):
            # A planted foot always touches row 59, including on stair treads.
            if lift or not (lr or ll):
                up += max(0,-toward*step*.39)
        if side and slot<10 and k=='L':
            up = 1
        ankle = local(x*(4.75 if slot>=60 else 4.0), stride, 56-up)
        knee = bend(root,ankle,6.32*s,Vector((x*.17,-1,.1)))
        joints.update({k+'s':sh,k+'e':elbow,k+'w':wrist,k+'h':root,k+'k':knee,k+'a':ankle})
    record = {key:pixel(value) for key,value in joints.items()}
    assert record['Rw']==p['grip'] and record['Lw']==p['off']
    return record, joints


def skeleton():
    """Optional editable inspection rig, one independent bone per segment."""
    bones = bpy.data.armatures.new("Paper guides")
    obj = bpy.data.objects.new("Contact rig",bones)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    for a,b in [('hip','collar'),('collar','head')]+[
        (k+a,k+b) for k in 'RL' for a,b in ('se','ew','hk','ka')]:
        bone = bones.edit_bones.new(a+'-'+b)
        bone.head, bone.tail = (0,0,0),(0,1,0)
    bpy.ops.object.mode_set(mode='OBJECT')
    return obj


def keyframe(arm, frame, joints):
    for bone in arm.pose.bones:
        a,b = [joints[name] for name in bone.name.split('-')]
        bone.location = a
        bone.rotation_quaternion = (b-a).to_track_quat('Y','Z')
        bone.scale = (1,(b-a).length,1)
        for path in ('location','rotation_quaternion','scale'):
            bone.keyframe_insert(data_path=path,frame=frame)
    if (frame-1)%88 == 0:
        cam.keyframe_insert(data_path='location',frame=frame)
        cam.keyframe_insert(data_path='rotation_euler',frame=frame)


rig = skeleton() if '--blend' in sys.argv else None
samples = {}
for art, directions in data.pop('pins').items():
    samples[art] = []
    for d, frames in enumerate(directions):
        for i, pin in enumerate(frames):
            baked, world = pose(d, i, pin)
            samples[art].append(baked)
            if rig and art=='adult':
                keyframe(rig,d*88+i+1,world)
if rig:
    for curve in cam.animation_data.action.fcurves:
        for k in curve.keyframe_points:
            k.interpolation = 'CONSTANT'
    scene.frame_end = 352
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'guides.blend'))

# Store only changed joints relative to the adult track.
master = samples['adult']
for art in samples.keys()-{'adult'}:
    samples[art] = [{k:v for k,v in frame.items() if v!=base[k]}
                    for frame,base in zip(samples[art],master)]
data['rig'] = samples
(ROOT/'tracks.json').write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf8')
print('Baked',len(samples)*352,'poses')
