"""Library and CLI for offline 4 x 88 HD-2D map actors."""
import argparse
import json
from pathlib import Path
import re
from PIL import Image
from pixel import Look, Pen, tones, tile, finish
from heads import head
from wardrobe import boots, trail, sleeve, collar, outfit, lamp

ROOT = Path(__file__).resolve().parent
DOCS = ROOT.parents[1]/'docs'/'sprite-overhaul'
DATA = json.loads((ROOT/'tracks.json').read_text(encoding='utf8'))
SAMPLES = [
    Look('traveler_m1','silver','tuft','ocean','ruby','42bbb4',bag=True),
    Look('traveler_f1','scarlet','wave','violet','wine','51b1df',
         'fur','pleat','feather',skin='rose',cape=True),
    Look('lamplighter','indigo','swept','indigo','honey','de8b3f',
         hem='robe',tail='bun',bag=True,gloves=False,beard=True,prop='lamp',skin='warm',wide=1),
]


class Frame:
    """Public drawing context for per-character accessories."""
    def __init__(self,look,face,slot):
        self.im = tile()
        self.look, self.face, self.slot = look, face, slot
        self.side = (0,1,0,-1)[face]
        self.back = face==2
        self.main, self.trim = tones[look.coat], tones[look.accent]
        self.wind = DATA['poses'][slot][2]
        self.blink = DATA['poses'][slot][-1]
        n = 88*face+slot
        tracks = DATA['rig']
        base = tracks['adult'][n]
        self.j = {**base,**tracks[look.key][n]} if look.key in tracks else base.copy()

    def pen(self,joint,flip=1):
        return Pen(self.im,*self.j[joint],flip)


def draw(look,face,slot,hook=None):
    """Hook receives (stage, Frame). Draw on frame.im in-place."""
    a = Frame(look,face,slot)
    if slot>=82 and slot<=83:
        return prone(look,face,slot,hook)
    near,far = ('R','L') if a.side==1 else ('L','R')
    if hook:
        hook('behind',a)
    trail(a)
    if a.side:
        sleeve(a,far)
    for leg in (far,near):
        boots(a,leg)
    outfit(a)
    if a.back and a.look.tail in ('long','braids','ponytail'):
        trail(a)
    if hook:
        hook('coat',a)
    high = slot in range(38,46) or slot in (48,49,66,72,73,84,85)
    if not high or a.back:
        if not a.side:
            sleeve(a,far)
        sleeve(a,near)
    collar(a)
    head(a)
    if hook:
        hook('head',a)
    if high and not a.back:
        if not a.side:
            sleeve(a,far)
        sleeve(a,near)
    if slot<38:
        if look.prop=='lamp':
            lamp(a)
        if hook:
            hook('tool',a)
    if hook:
        hook('top',a)
    return finish(a.im)


def prone(look,face,slot,hook):
    # Two collapsed contacts. Move the head and arms independently of the legs.
    a = Frame(look,face,slot)
    d = a.side or (1 if face==0 else -1)
    tuck = slot==82
    a.j.update(hip=(32-5*d,51),collar=(32+5*d,46 if tuck else 51),
               head=(32+13*d,44 if tuck else 50))
    for i,k in enumerate('RL'):
        a.j[k+'h']=(32-5*d,51+2*i)
        a.j[k+'k']=(32-(4+i*7)*d,56-i*4)
        a.j[k+'a']=(32-(13+i*5)*d,56-i)
        a.j[k+'s']=(32+4*d,48 if tuck else 51)
        a.j[k+'e']=(32+(5+4*i)*d,56)
        a.j[k+'w']=(32+(10+5*i)*d,57)
        boots(a,k)
    p = Pen(a.im,32,51,d)
    c = a.main
    p.poly(c[0],(-12,6),(-8,-3),(3,-8 if tuck else -4),(8,-1),(4,6))
    p.poly(c[2],(-11,5),(-7,-2),(2,-7 if tuck else -3),(6,0),(4,2),(-2,0))
    p.line(c[4],(-7,-2),(1,-6 if tuck else -3))
    p.line(a.trim[2],(-4,-2),(-2,5),width=2)
    sleeve(a,'L')
    collar(a)
    sleeve(a,'R')
    layer = a.im
    a.im = tile()
    a.j['head']=(32,32)
    head(a)
    if hook:
        hook('head',a)
    # Turn a discrete cel exactly a quarter turn for the last contact.
    if not tuck:
        a.im = a.im.transpose(Image.Transpose.ROTATE_270 if d>0 else Image.Transpose.ROTATE_90)
    bounds = a.im.getbbox()
    x = 13*d
    layer.alpha_composite(a.im,(x, (54 if tuck else 59)-bounds[3]))
    bottom = layer.getbbox()[3]
    if bottom!=59:
        aligned = tile()
        aligned.paste(layer,(0,59-bottom))
        layer = aligned
    return finish(layer)


def sheet(look,hook=None):
    result = Image.new('RGBA',(1408,1024))
    for n in range(352):
        try:
            result.paste(draw(look,n//88,n%88,hook),(n%22*64,n//22*64))
        except Exception as e:
            raise RuntimeError(f"{look.key} face={n//88} slot={n%88}") from e
    return result


def export(look,out,hook=None):
    if not re.fullmatch('[a-z][a-z_0-9]*',look.key):
        raise ValueError(look.key)
    path = Path(out)/f'{look.key}.png'
    path.parent.mkdir(parents=True,exist_ok=True)
    image = sheet(look,hook)
    image.save(path,compress_level=9)
    return path


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,default=DOCS)
    parser.add_argument('--recipes',type=Path,help='UTF-8 JSON list of Look objects')
    args=parser.parse_args()
    looks = [Look(**record) for record in json.loads(args.recipes.read_text(encoding='utf-8-sig'))] if args.recipes else SAMPLES
    if len({look.key for look in looks})!=len(looks):
        raise ValueError('Duplicate key')
    for look in looks:
        print(export(look,args.out))
