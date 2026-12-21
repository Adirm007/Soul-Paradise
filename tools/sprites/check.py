"""Fast, local sprite acceptance checks. Exit nonzero and report exact failed slots."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image

from sprites import DATA, DOCS, ROOT, SAMPLES, Frame
from pixel import shine


def validate_tracks():
    # Check all live wrist pins and the actual JS timings against the bake.
    src = json.loads(subprocess.check_output(['node',str(ROOT/'source.mjs')]))
    pins = src.pop('pins')
    if any(DATA[k]!=v for k,v in src.items()):
        raise ValueError('motion.js changed. Re-bake and review the grid.')
    for key,faces in pins.items():
        for f,frames in enumerate(faces):
            for slot,p in enumerate(frames):
                n=f*88+slot
                joints={**DATA['rig']['adult'][n],**DATA['rig'][key][n]}
                if p['grip']!=joints['Rw'] or p['off']!=joints['Lw']:
                    raise ValueError(f'{key}/{f}/{slot} wrist mismatch. Re-bake.')


def connected(mask):
    # Bitboard flood fill, safe because the alpha border must be clear.
    bits = int.from_bytes(np.packbits(mask,bitorder='little').tobytes(),'little')
    section = bits & -bits
    while section!=bits:
        row = section | (section<<1) | (section>>1)
        following = (row | (row<<64) | (row>>64)) & bits
        if following==section:
            return False
        section = following
    return True


def audit(path):
    path=Path(path)
    art = path.stem
    errors = {}
    def fail(msg,frame=None):
        errors.setdefault(msg,[]).append(frame)

    with Image.open(path) as sheet:
        if sheet.size!=(1408,1024) or sheet.mode!='RGBA':
            raise ValueError(f'{path} must be 1408 by 1024 RGBA')
        frames = np.asarray(sheet).reshape(16,64,22,64,4).transpose(
            (0,2,1,3,4)).reshape(4,88,64,64,4)
    if not np.isin(frames[:,:,:,:,3],[0,255]).all():
        fail('translucent pixels')
    look = next((s for s in SAMPLES if s.key==art),None)
    if len({row[0].tobytes() for row in frames})!=4:
        fail('repeat facing')
    result = {}
    for face,rows in enumerate(frames):
        key = DATA['faces'][face]
        if len({r[59].tobytes() for r in rows[:10]})!=1:
            fail('moving idle feet',key)
        counts={name:len({r.tobytes() for r in rows[c['first']:c['first']+c['count']]})
                for name,c in DATA['clips'].items()}
        for name,count in counts.items():
            if count < (8 if name in ('idle','walk') else min(2,DATA['clips'][name]['count'])):
                fail(f'insufficient distinct {name} poses',key)
        for slot,frame in enumerate(rows):
            n=88*face+slot
            mask = frame[:,:,3]!=0
            if not mask.any():
                fail('empty',n)
                continue
            if mask[[0,-1],:].any() or mask[:,[0,-1]].any():
                fail('clipping',n)
            if not connected(mask):
                fail('detached pixels',n)
            if not mask[59].any() or mask[60:].any():
                fail('floor contact',n)
            if (frame[:,:,:3].max(axis=2)[mask]<19).any():
                fail('black outline',n)
            if slot not in (82,83):
                joints={**DATA['rig']['adult'][n],**DATA['rig'].get(art,DATA['rig']['adult'])[n]}
                for wrist in ('Rw','Lw'):
                    x,y = joints[wrist]
                    if not mask[y,x]:
                        fail('empty '+wrist,n)
        if look and face!=2:
            for slot in range(7):
                x,y=Frame(look,face,slot).j['head']
                eyes = rows[slot,y+1:y+5,x-6:x+7]
                if np.all(eyes==shine,axis=2).sum() < (2 if face==0 else 1):
                    fail('eye catchlight',face*88+slot)
        yy,xx=np.nonzero(rows[0,:,:,3])
        height=int(yy.max()-yy.min()+1)
        if not 32<=height<=58:
            fail('standing height',key)
        result[key]={'height':height,'width':int(xx.max()-xx.min()+1),
                     'distinct':len({r.tobytes() for r in rows}),'clips':counts}
    return {'key':art,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),
            'directions':result,'errors':errors}


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('files',nargs='*',type=Path)
    parser.add_argument('--report',type=Path)
    args=parser.parse_args()
    validate_tracks()
    records=[]
    for path in args.files or [DOCS/(s.key+'.png') for s in SAMPLES]:
        item=audit(path)
        records.append(item)
        print(item['key'],item['errors'] or 'PASS')
    if args.report:
        args.report.write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    raise SystemExit(int(any(r['errors'] for r in records)))
