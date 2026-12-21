"""Make 4x contact sheets, four-way GIFs and the offline viewer's local timing data."""
import json
from PIL import Image, ImageDraw
from sprites import DOCS, DATA, SAMPLES

SHOTS=[(0,0),(1,0),(2,0),(3,0),(3,10),(1,14),(0,23),(2,39),
       (0,49),(1,57),(3,66),(1,83)]
BG='#435970'
DARK='#394d66'


def frame(atlas,d,slot):
    n=d*88+slot
    x,y=n%22*64,n//22*64
    return atlas.crop((x,y,x+64,y+64))


def preview(atlas,shots,columns):
    result=Image.new('RGB',(64*columns,64*(len(shots)//columns)),BG)
    p=ImageDraw.Draw(result)
    for i,(d,k) in enumerate(shots):
        x,y=i%columns*64,i//columns*64
        if (i%columns+i//columns)%2:
            p.rectangle((x,y,x+63,y+63),fill=DARK)
        p.ellipse((x+20,y+58,x+44,y+61),fill='#27334a')
        cel=frame(atlas,d,k)
        result.paste(cel,(x,y),cel)
    return result.resize((result.width*4,result.height*4),Image.Resampling.NEAREST)


def timeline():
    for name,c in DATA['clips'].items():
        slots=DATA['idleSlots'] if name=='idle' else range(c['first'],c['first']+c['count'])
        for _ in range(2 if name in ('walk','climb') else 1):
            start=0
            for i,k in enumerate(slots):
                end=round(c['duration']*(i+1)/len(slots)/10)*10
                yield k,end-start
                start=end


def build(key):
    with Image.open(DOCS/(key+'.png')) as atlas:
        preview(atlas,SHOTS,6).save(DOCS/(key+'-4x.png'))
        # First quantize exact RGB colours to indices. Never dither the animation.
        frames=[]
        times=[]
        last=None
        for slot,delay in timeline():
            if last==slot:
                times[-1]+=delay
                continue
            last=slot
            pic=preview(atlas,[(face,slot) for face in (0,1,2,3)],4)
            if len(pic.getcolors(4096))>256:
                raise ValueError(f'{key} exceeds GIF palette')
            frames.append(pic.quantize(dither=Image.Dither.NONE))
            times.append(delay)
        frames[0].save(DOCS/(key+'-4x.gif'),save_all=True,append_images=frames[1:],
                       loop=0,duration=times,optimize=False,disposal=2)
        with Image.open(DOCS/(key+'-4x.gif')) as decoded:
            if decoded.n_frames!=len(times):
                raise ValueError(f'{key} dropped frames')
            for i,(original,delay) in enumerate(zip(frames,times)):
                decoded.seek(i)
                if (decoded.info['duration']!=delay or
                        decoded.convert('RGB').tobytes()!=original.convert('RGB').tobytes()):
                    raise ValueError(f'{key} colour or timing mismatch at {i}')
        print(key,len(frames),'frames',sum(times),'ms')


if __name__=='__main__':
    for sample in SAMPLES:
        build(sample.key)
    timing={k:DATA[k] for k in ('clips','idleSlots','faces')}
    (DOCS/'timeline.js').write_text('const timing = '+json.dumps(timing,indent=2)+';\n',encoding='utf8')
