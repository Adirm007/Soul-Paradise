"""Indexed colour ramps and one-pixel drawing operations. No vector resampling."""
from dataclasses import dataclass

from PIL import Image, ImageDraw
import numpy as np


def rgb(code):
    return tuple(bytes.fromhex(code.lstrip('#')))+(255,)


def ramp(text):
    """Six stops: seam / shadow / local / light / shine / spark."""
    result = tuple(map(rgb,text.split()))
    if len(result)!=6:
        raise ValueError('A ramp needs six RGB colours')
    return result


ink = rgb('21192d')
coal = rgb('33253c')
shine = rgb('fff9dd')
rim = rgb('ffc574')
gold = ramp('5d3230 a05129 cf7732 f2ac45 ffd979 fff0af')
linen = ramp('533644 926255 be8c6a e6bb87 f9dfae fff2d4')
hide = ramp('301d30 512e34 804333 af6141 d58a57 f3b76b')
steel = ramp('302438 524258 817080 ae9b96 e7cdb1 fff0cb')
night = ramp('19162a 2b233e 413651 5f526e 867591 c1a7ad')
ribbon = ramp('3d2038 772939 ae495b df7c73 ffd594 fff1bb')
skin = {
    'light':ramp('633044 b8544b e18766 ffb67e ffd5a1 ffe6bf'),
    'rose':ramp('713046 c85753 e58876 ffac87 ffd4a7 ffebc9'),
    'warm':ramp('4a2436 893a35 be6042 e58a58 ffb576 ffdc98'),
    'umber':ramp('321d31 612b37 884036 ae5b3f dc854d f8b876'),
    'porcelain':ramp('46304a 896072 ba8a90 e7bdb0 ffdec6 fff8db'),
}
tones = {
    'silver':ramp('372947 5c516d 8986a1 b2b7cd e6e1dd fff6cf'),
    'scarlet':ramp('421931 741e34 ac2935 d94634 f87140 ffa755'),
    'indigo':ramp('1c172c 322544 493e61 61587c 887598 c9a5a5'),
    'ocean':ramp('191930 252949 304568 40658a 6093a2 aacac0'),
    'ruby':ramp('3d162f 712038 a92840 d94542 f57049 ffba68'),
    'wine':ramp('311832 52203a 802443 b43b52 dd5a61 ff9369'),
    'jade':ramp('162334 1a383f 23605a 3f8972 78bc84 c6dd96'),
    'violet':ramp('201931 342647 493761 64518a 9174af c39ac8'),
    'brass':gold, 'sand':linen, 'leather':hide, 'steel':steel, 'night':night,
    'ribbon':ribbon, 'honey':ramp('582038 913037 c9612b f6942c ffca4e ffe28c'),
    'chestnut':ramp('32192d 5c2630 883830 b45430 df8142 ffb665'),
    'blond':ramp('592435 a14838 cd7442 f79f4a ffd77e fff1ae'),
    'ice':ramp('1d1c39 333a67 576988 85a3b0 b2d4cf e1f4d6'),
    'pine':ramp('1b1e2e 263135 374e41 5c7354 9ba95f d1c875'),
    'teal':ramp('182039 253248 226272 258992 4ac1af c4f3c7'),
}


@dataclass(frozen=True)
class Look:
    # Use a stable png stem. Extra drawing callbacks can use any additional values.
    key: str
    hair: str
    cut: str
    coat: str
    accent: str
    eyes: str
    collar: str = 'scarf'
    hem: str = 'split'
    hat: str = ''
    prop: str = ''
    skin: str = 'light'
    tail: str = ''
    cape: bool = False
    bag: bool = False
    beard: bool = False
    wide: int = 0
    gloves: bool = True
    ears: str = ''


class Pen:
    """Coordinates relative to a joint. Local -x points forward on left profiles."""
    def __init__(self, tile, x=0, y=0, flip=1):
        self.im, self.x, self.y, self.f = tile, x, y, flip
        self.draw = ImageDraw.Draw(tile)

    def at(self,x,y):
        return (self.x+self.f*x, self.y+y)

    def pixel(self,c,x,y):
        self.draw.point(self.at(x,y),fill=c)

    def line(self,c,*coords,width=1):
        self.draw.line([self.at(x,y) for x,y in coords],fill=c,width=width)

    def poly(self,c,*coords):
        self.draw.polygon([self.at(x,y) for x,y in coords],fill=c)

    def rect(self,c,x,y,u,v):
        a,b = self.at(x,y)
        z,t = self.at(u,v)
        self.draw.rectangle((min(a,z),min(b,t),max(a,z),max(b,t)),fill=c)

    def grid(self,x,y,palette,pattern):
        for j,row in enumerate(pattern.strip().split()):
            for i,n in enumerate(row):
                if n!='.':
                    self.pixel(palette[int(n)],x+i,y+j)


def tile():
    return Image.new('RGBA',(64,64))


def outline(img):
    """One connected 4-neighbour contour. Dye the contour from its source pixel."""
    a = np.array(img)
    alpha = a[:,:,3]!=0
    grow = np.zeros_like(alpha)
    colour = np.zeros_like(a)
    for delta,axis in ((1,0),(-1,1),(1,1),(-1,0)):
        mask = np.roll(alpha,delta,axis)&~alpha&~grow
        grow |= mask
        colour[mask] = np.roll(a,delta,axis)[mask]
    c = colour[grow,:3].astype(np.uint16)
    a[grow,:3] = [20,15,33]+c//12
    a[grow,3] = 255
    return Image.fromarray(a)


def finish(img):
    """Edge light from upper left on a few exposed ledges. Never fuzz alpha."""
    a = np.array(img)
    solid = a[:,:,3]!=0
    if solid[[0,-1],:].any() or solid[:,[0,-1]].any():
        raise ValueError("A drawing touched the edge before outlining")
    west = np.roll(solid,1,1)
    top = np.roll(solid,1,0)
    light = (solid & ~west & ~top & (a[:,:,0]>75) &
             (np.roll(solid,-1,0)|np.roll(solid,-1,1)))
    a[light,:3] = (a[light,:3].astype(np.uint16)+[510,376,186])//3
    # Remove isolated flecks before laying the outside edge.
    neighbors = (west | top | np.roll(solid,-1,1) | np.roll(solid,-1,0))
    for dx in (-1,1):
        for dy in (-1,1):
            neighbors |= np.roll(solid,(dy,dx),(0,1))
    a[solid & ~neighbors] = 0
    return outline(Image.fromarray(a))
