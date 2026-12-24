"""Soul Paradise 原创像素材质库。仅依赖 NumPy、Pillow。

python -B tools/textures/pbr_synth.py --self-test
python -B tools/textures/pbr_synth.py wetCobble tile --out <目录> --cluster 2

generate(kind, seed=0, size=256, cluster=2) 返回 dict[str, PIL.Image]，部分 v4 表面另含 emissive。
albedo 是 sRGB 原色，法线 normal 为 OpenGL +Y，orm 是线性 AO/粗糙度/金属度。
cluster 控制每笔占用的输出像素宽度，建议 1 或 2。先画在逻辑像素格上，
再烘焙并以最近邻输出，三张图的细节共用同一取样位置。无外部素材。
"""
import argparse
from io import BytesIO
from pathlib import Path
from typing import NamedTuple
from zlib import crc32

import numpy as np
from PIL import Image

if __package__:
    from . import normal_baker
else:
    import normal_baker


# 与 city-kit-base.js 对齐的原色与通用表面。额外装饰只在特定构件上选用。
BASE = dict(
    stone="b9a792", basalt="534f58", brick="bf6248", marble="f6e2c4",
    tile="404556", wood="a36640", bark="754333", leaf="639065",
    copper="d7824c", iron="555460", gold="ffc469", glass="b8eaf1",
    light="ffebaf", paper="ffe3b1", velvet="fff5ed", water="6fc3bd",
    lacquer="de3822", daylight="c0e5f8", crystal="deebff", snow="eaf1f7",
    ice="aed9eb", frost="d3e6f2", moss="4b6e49", mud="5b4636",
    slate="5b6472", thatch="c6a15e", plaster="e6dccb", soot="2f2d32",
    mortar="9c9284", stainedGlass="d07ab8", rust="8c472d", brass="d8ad56",
    bronze="8c6d42", sandstone="d4b687", granite="818389", cedarWood="8b4c32",
    bamboo="b7a663", parchment="f0dfb8", obsidian="25242d", cinder="493b37",
    ash="7e7975", darkWood="563928", weatheredStone="888177",
    copperPatina="589485", snowRoof="dfe9f2", wetCobble="646269")
EXTRA = dict(cobble="968374", terracotta="ad4731", herringbone="a56640",
             checkerMarble="ede1c9", wainscot="693e2a", wallpaper="28444a",
             carpet="942e37", shoji="ffe4b9", grass="819846")
KINDS = tuple(BASE) + tuple(EXTRA)


def rgb(code):
    return np.array(list(bytes.fromhex(code)), dtype=float)


def sat(x):
    return np.clip(x, 0, 1)


def blend(a, b, t):
    return a + (b - a) * t


def paint(color, pigment, mask):
    if isinstance(pigment, str):
        pigment = rgb(pigment)
    return blend(color, pigment, sat(mask)[..., None])


def tone(base, exposure):
    """收拢到离散明度，暗部偏靛，亮部留少量暖色。"""
    v = np.rint(exposure * 15)[..., None] / 15
    return (base * v + np.maximum(0, 1 - v) * [-9, 3, 25]
            + np.maximum(0, v - 1) * [20, 9, 0])


def index(u):
    return np.floor(u).astype(np.int32)


def fraction(u):
    return u - np.floor(u)


def to_edge(u):
    return .5 - abs(fraction(u) - .5)


class Canvas:
    """图案参数使用 256 单位。随机数只随材质和种子变化，与取样窗口无关。"""

    def __init__(self, kind, seed, n, pad=0):
        self.kind = kind
        self.base = rgb(V4[kind].color if kind in V4 else (BASE | EXTRA)[kind])
        self.rng = np.random.default_rng(crc32(f"{kind}/{seed}".encode()))
        self.n = n
        px = (np.arange(-pad, n + pad) + .5) * (256 / n)
        self.x, self.y = np.meshgrid(px, px)
        self.wash = self.noise(5)
        self.chip = self.noise(32)
        self.fine = self.noise(96)
        self.grit = .09*self.wash + .08*self.chip + .07*self.fine
        self.wear = (self.chip + self.fine > 1.12)

    def noise(self, nx, ny=None, x=None, y=None):
        """双轴循环的格点色块；平滑插值用于形状，最终落笔时分阶。"""
        ny = ny or nx
        u = (self.x if x is None else x) * (nx / 256)
        v = (self.y if y is None else y) * (ny / 256)
        i, j = index(u), index(v)
        a, b = u-i, v-j
        a, b = a*a*(3-2*a), b*b*(3-2*b)
        grid = self.rng.uniform(-1, 1, (ny, nx))
        top = blend(grid[j % ny, i % nx], grid[j % ny, (i+1) % nx], a)
        bot = blend(grid[(j+1) % ny, i % nx], grid[(j+1) % ny, (i+1) % nx], a)
        return blend(top, bot, b)

    def cells(self, nx, ny, jitter=.65):
        """扰动 Voronoi，返回到种子、分界线的距离近似值与每块独立的颜色参数。"""
        u = self.x * (nx / 256) + .09*self.wash + .042*self.chip
        v = self.y * (ny / 256) + .12*self.noise(7) + .038*self.fine
        i, j = index(u), index(v)
        grid = self.rng.uniform(-1, 1, (ny, nx, 3))
        first, second = np.full_like(u, np.inf), np.full_like(u, np.inf)
        tint = np.zeros_like(u)
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                row, col = j+dy, i+dx
                a, b, c = grid[row % ny, col % nx].transpose(2, 0, 1)
                d = (u-col-.5-a*jitter*.5)**2 + (v-row-.5-b*jitter*.5)**2
                tint = np.where(d < first, c, tint)
                second = np.minimum(second, np.maximum(first, d))
                first = np.minimum(first, d)
        radius = np.sqrt(first)
        return radius, .5*(np.sqrt(second)-radius), tint

    def courses(self, cols, rows, jitter=.15, warp=.0):
        """错缝砌筑或铺板。两块相邻石料共用分隔点，首尾亦然。"""
        v = (self.y + warp*(self.noise(12) + .45*self.chip)) * (rows/256)
        row = index(v) % rows
        offset = self.rng.uniform(-.1, .1, rows) + .5*(np.arange(rows) % 2)
        u = (self.x + warp*self.noise(13)) * (cols/256) + offset[row]
        cuts = self.rng.uniform(-jitter, jitter, (rows, cols))
        col = index(u)
        col += (fraction(u) >= 1+cuts[row, (col+1) % cols]).astype(int)
        col -= (u-col < cuts[row, col % cols]).astype(int)
        start, end = cuts[row, col % cols], 1+cuts[row, (col+1) % cols]
        return ((u-col-start)/(end-start), fraction(v), col % cols, row,
                (end-start)*(256/cols))


def _basalt_hex(c, cols=12, rows=14, irregularity=.06):
    """周期六棱玄武岩柱截面，12×14 格对应 4 m 下约 0.33 m 六边形。"""
    dx, dy = 256 / cols, 256 / rows
    u = (c.x + .55*c.noise(10) + .22*c.fine) / dx
    v = (c.y + .55*c.noise(11) + .22*c.chip) / dy
    i, j = index(u), index(v)
    grid = c.rng.uniform(-1, 1, (rows, cols, 3))
    first = np.full_like(u, np.inf)
    second = np.full_like(u, np.inf)
    tint = np.zeros_like(u)
    for dr in range(-1, 2):
        for dc in range(-1, 2):
            row, col = j + dr, i + dc
            rmod, cmod = row % rows, col % cols
            jx, jy, tv = grid[rmod, cmod].transpose(2, 0, 1)
            cx = (col + .5*(rmod & 1) + .5 + jx*irregularity) * dx
            cy = (row + .5 + jy*irregularity) * dy
            d2 = (u*dx - cx)**2 + (v*dy - cy)**2
            tint = np.where(d2 < first, tv, tint)
            second = np.minimum(second, np.maximum(first, d2))
            first = np.minimum(first, d2)
    # 垂直平分线到当前点的精确像素距离
    d = (second - first) / (2 * dx) - .35*c.fine - .55*c.wear
    crown = sat(1 - np.sqrt(first) / (dx * .62))
    return d, crown, tint


def masonry(c):
    k = c.kind
    wet = k == "wetCobble"
    brick = k == "brick"
    cobble = wet or k == "cobble"
    basalt = k == "basalt"
    if cobble:
        radius, border, tint = c.cells(18, 18, .78)
        # 以圆角削掉多边形尖端，18×18 对应 4 m 下 0.16–0.26 m 卵石。
        d = 14*border - 4.8*np.maximum(radius-.42, 0) - .32*c.fine
        crown = sat(1 - 1.55*radius)
    elif basalt:
        d, crown, tint = _basalt_hex(c)
    else:
        if brick:
            cols, rows, jitter, warp = 12, 32, .08, .35
        elif k == "stone":
            cols, rows, jitter, warp = 8, 12, .25, 1.25
        else:
            cols, rows, jitter, warp = 6, 10, .24, 1.5
        u, v, i, j, width = c.courses(cols, rows, jitter, warp)
        tint = c.rng.uniform(-1, 1, (rows, cols))[j, i]
        row_h = 256 / rows
        if brick:
            # 32 排 × 12 列（4 m 下 0.33×0.125 m，恰好每排 4 逻辑像素，无摩尔纹）
            vx = to_edge(u) * width
            vy_low = fraction(v) * row_h
            vy_hi = (1 - fraction(v)) * row_h
            joint = (vy_low < 2.0) | (vx < 1.05)
            d = np.minimum(vx, np.minimum(vy_low - 1.0, vy_hi)) - .22*c.fine
            crown = sat(np.minimum(vx, vy_hi) / 3.0)
        else:
            dx, dy = to_edge(u)*width, to_edge(v)*row_h
            d = np.minimum(dx, dy) - np.maximum(0, 4-dx-dy)*.4
            d -= .85*c.fine + .95*c.wear
            crown = sat(d*.13)
    if brick:
        bevel = sat((d - .2) / 1.8)
        rim = (~joint) & (fraction(v) > .62) & (c.chip > -.45)
    else:
        jlim = .85 if cobble else 1.25 if basalt else 1.05
        joint = d < jlim
        bevel = sat((d - .45) / (1.8 if cobble else 2.4))
        rim = (d > (1.4 if cobble else 1.6)) & (d < (2.6 if cobble else 3.2)) & (c.chip > -.38)
    flake = (c.chip + c.fine < -1.02)
    value = (.70 + .21*bevel + .10*crown + .17*tint + c.grit
             + .15*rim - .14*flake + .10*c.wear)
    color = tone(c.base, value)
    if not basalt:
        color = paint(color, "cc8a53" if brick else "dcb47c", sat(tint+c.chip*.35)*.22)
    mortar = tone(rgb("b2a18a" if brick else "2b2933" if basalt else "494040"), .95+c.grit*1.6)
    color = paint(color, mortar, joint)
    height = .10 + bevel*(.48+.10*tint+.13*crown) + .05*c.fine - .06*flake
    if brick:
        height = np.where(joint, .08 + .02*c.fine, .44 + .16*bevel + .08*tint + .04*c.fine)
    rough = .81 - .10*bevel + .10*c.chip + .09*c.fine + .10*joint
    if k == "weatheredStone" or cobble:
        sprout = c.noise(8) + .3*c.fine + .14*c.chip
        moss = sat((sprout - (.43 if cobble else .16) - .17*np.maximum(d, 0))*4)
        color = paint(color, tone(rgb("58613c"), .94 + 2*c.grit), moss)
        height += .17*moss
        rough += .12*moss
    if wet:
        # 低洼处先蓄水，跨多块石料形成连续水面，湿区压平法线、降低粗糙度。
        waterline = .12 + .63*c.noise(4, 5) + .11*c.wash
        pool = sat((waterline-height)*9)
        film = sat(.48 + .65*c.wash + .17*c.fine)
        color = paint(color, "233046", .23*film + .22*pool)
        color = paint(color, "adccd3", .35*((pool > .15) & (pool < .65)))
        height = np.maximum(height, waterline)
        rough = blend(rough*.70, .19, film)
        rough = blend(rough, .065, pool)
    return color, height, rough, 0.


def roof(c):
    slate = c.kind == "slate"
    rows, cols = 16, 16
    # 16 排对应 4 m 下 0.25 m 瓦排距（8 逻辑像素/排）。板岩按排错开半片。
    v = c.y/(256/rows) + .028*c.chip + .018*c.fine
    u = c.x/(256/cols) + .5*(index(v) % 2) if slate else c.x/(256/cols)
    edge = 2*to_edge(u)
    arch = np.sqrt(sat(1-(1-edge)**2))
    if slate:
        arch = sat(edge*5.5)
    else:
        v -= .22*arch**2
    tint = c.rng.uniform(-1, 1, (rows, cols))[index(v) % rows, index(u) % cols]
    lap = fraction(v)
    under = sat(lap*4)
    lip = (lap > .82) & (edge > .16)
    scuff = lip & (c.fine + c.chip > .72)
    value = (.22 + .48*arch + .29*under + .11*tint + .27*lip
             - .10*(edge < .16) + .08*(arch > .95) - .15*(lap < .10))
    tile = rgb("535767") if c.kind == "snowRoof" else c.base
    color = tone(tile, value+c.grit)
    color = paint(color, "ce9d74" if c.kind == "terracotta" else "a89882", .48*scuff)
    height = (.10 + .34*arch + .12*under + .23*lap - .09*(edge < .16)
              + .025*c.chip + .07*lip - .10*scuff)
    rough = (.67 if c.kind in ("slate", "terracotta") else .44) + .09*c.fine - .12*lip + .22*scuff
    if c.kind == "snowRoof":
        snow = sat((.59 + .55*c.wash + .21*c.chip + .12*c.fine - .45*lap)*4)
        color = paint(color, tone(c.base, .93+c.grit*.65+.10*arch), snow)
        height = blend(height, .91+.06*c.wash+.04*c.chip, snow)
        rough = blend(rough, .88+.06*c.fine, snow)
    return color, height, rough, 0.


def parquet(c):
    # 在斜格上用 i-j 的余数将 4:1 横板和竖板互锁。索引取每块板的起点。
    x, y = (c.x+c.y)/16, (c.y-c.x)/16
    i, j = index(x), index(y)
    r = (i-j) % 8
    along = np.where(r < 4, r+fraction(x), 7-r+fraction(y))
    across = np.where(r < 4, fraction(y), fraction(x))
    col = np.where(r < 4, i-r, i)
    row = np.where(r < 4, j, j-7+r)
    return along/4, across, col % 16, row % 16, 45.25


def timber(c):
    k = c.kind
    parquetry = k == "herringbone"
    if parquetry:
        u, v, i, j, width = parquet(c)
        depth = 11.31
        rows, cols = 16, 16
    elif k == "lacquer":
        # 2 m 周期下 10 条板 = 0.20 m 板宽
        rows, cols = 10, 3
        u, v, i, j, width = c.courses(cols, rows, .22, .35)
        depth = 256 / rows
    else:
        # 4 m 周期下 20 条板 = 0.20 m 板宽
        rows, cols = 20, 4
        u, v, i, j, width = c.courses(cols, rows, .22, .25)
        depth = 256 / rows
    tint, phase, knot, pitch = c.rng.uniform(-1, 1, (rows, cols, 4))[j, i].transpose(2, 0, 1)
    dx, dy = to_edge(u)*width, to_edge(v)*depth
    d = np.minimum(dx, dy)
    # 偏心年轮，遇到枝节时纤维向两侧分流。
    a = (u-.5-.26*phase)*width*.48
    b = (v-.5-.21*tint)*depth
    r = np.hypot(a, b)
    knot_mask = (knot > .28) & (r < depth*.38)
    warp = np.where(knot > .28, 1.35*b*np.exp(-r*r*(.021*(25.6/depth)**2)), 0)
    heart = np.hypot((u-.4)*6, (v+1.1+pitch)*depth)
    grain = fraction((heart+warp)*(.24+.05*tint) + .12*c.chip + .04*c.fine)
    rings = np.where(knot_mask, fraction(r*.45) < .35, grain < .19)
    groove = d < (.84 if depth > 18 else .75)
    nail_r = 2.9 if depth > 18 else 1.7
    nail = (dx-3.2)**2 + (dy-depth*.24)**2 < nail_r if not parquetry else np.zeros_like(groove)
    splinter = (grain > .87) & (c.chip > .02)
    edge = (d < (2.25 if depth > 18 else 1.75)) & ~groove & (c.fine > -.45)
    value = (.95 + .15*tint + .12*edge + c.grit*.72 + .10*splinter
             - .15*rings - .12*knot_mask - .22*(knot_mask & (r < 1.6)))
    if k == "lacquer":
        value = .96 + .44*(value-.96)
    color = tone(c.base, value)
    color = paint(color, "251a22", groove*.8)
    color = paint(color, tone(rgb("534342"), .92+c.fine*.45), nail)
    height = .23 + .34*sat(d/2.0) - .04*rings - .17*nail + .025*c.fine + .045*tint
    rough = (.28 if k == "lacquer" else .57 if parquetry else .71)
    return color, height, rough+.08*rings+.07*c.chip-.12*edge, .72*nail


def stems(c):
    x = c.x + 4*c.noise(6, 4) + 1.35*c.noise(18, 7)
    fibre = c.noise(55, 6, x=x)
    line = c.noise(96, 9, x=x)
    k = c.kind
    if k == "bamboo":
        # 2 m 周期下 24 竿×7 节（竿径 0.083 m，竹节距 0.286 m）
        su = c.x * (24 / 256)
        stem = index(su) % 24
        phase = c.rng.uniform(0, 1, 24)[stem]
        tint = c.rng.uniform(-.10, .10, 24)[stem]
        node = fraction(c.y * (7 / 256) + phase + .025*c.wash)
        edge = 2 * to_edge(su)
        seam = edge < .20
        round_sh = np.sqrt(sat(1 - (1 - edge)**2))
        relief = (.14*(node < .08) - .14*(node > .92) - .34*seam
                  + .10*round_sh + .05*fibre + tint)
        rough = .52 - .05*round_sh
    elif k == "thatch":
        straw = fraction(c.y/64 + .25*fibre + .12*line)
        relief = .17*fibre + .10*line + .10*(straw > .88) - .22*(straw < .15)
        rough = .89
    else:
        cuts = (fibre + .40*line < -.35)
        relief = .19*fibre - .20*cuts + .11*c.noise(19, 4, x=x)
        rough = .91
    return tone(c.base, .97+relief+c.grit), .55+relief, rough+.08*line, 0.


def inlay(c):
    """木格与护墙板，用嵌套线脚和金属细条保留窗框和壁板的边缘层级。"""
    shoji = c.kind == "shoji"
    u = to_edge(c.x/(32 if shoji else 64)) * (32 if shoji else 64)
    v = to_edge(c.y/64)*64 if shoji else to_edge(c.y/128)*128
    d = np.minimum(u, v)
    grain = np.where(u < v, c.noise(80, 6), c.noise(6, 80))
    if shoji:
        frame = d <= 3.1
        rail = (to_edge(c.y/16)*16 < 1.1) | (to_edge(c.x/64)*64 < 5.1)
        wood = tone(rgb("744329"), .82+.24*frame+.14*grain)
        color = paint(tone(c.base, .97+c.grit*.6), wood, frame | rail)
        return color, .22+.22*rail+.36*frame, .86-.18*rail+.07*c.chip, 0.
    gold = (d > 5) & (d <= 7)
    relief = .20*(d < 4) - .21*((d > 7) & (d < 11)) + .13*gold - .11*(d > 14)
    color = tone(c.base, .96+relief+.13*grain+c.grit*.7)
    color = paint(color, tone(rgb("c99044"), .91+c.grit), gold)
    return color, .54+relief+.03*grain, .63-.27*gold+.08*c.fine, .78*gold


def marble(c):
    k = c.kind
    # 4 m 周期下 8×8 正交方格（每格 0.50 m = 16 逻辑像素），大尺度低对比淡脉纹
    u, v = c.x/32, c.y/32
    checker = k == "checkerMarble"
    obs = k == "obsidian"
    dark = (index(u)+index(v)) % 2 == 1 if checker else obs
    tile_tint = c.rng.uniform(-.04, .04, (8, 8))[index(v) % 8, index(u) % 8]
    value = c.noise(3, 4) + .28*c.noise(9) + .10*c.chip + .04*c.fine
    veins = sat(1-abs(value+.06)*6)**2
    threads = sat(1-abs(value-.19)*18)
    base = np.where(np.asarray(dark)[..., None], rgb("302f38"), c.base)
    color = tone(base, .98 + .06*value + tile_tint + .38*c.grit)
    color = paint(color, "c39c72" if not obs else "6e5b88",
                  veins*(.28 if k == "marble" else .45) + threads*(.12 if k == "marble" else .20))
    grout = ((fraction(u) < 1/16) | (fraction(v) < 1/16)) & (not obs)
    color = paint(color, "8a7d72" if k == "marble" else "7c7169", grout)
    rough = (.22 if obs else .31) + .07*c.chip + .08*veins + .34*grout
    return color, .52 - .19*grout - .02*veins + .009*c.fine, rough, 0.


def fabric(c):
    k = c.kind
    x, y = c.x, c.y
    warp = c.noise(90, 7)
    weft = c.noise(7, 90)
    thread = np.where((index(x/2)+index(y/2)) % 2 == 0, warp, weft)
    if k not in ("carpet", "wallpaper"):
        paper = k in ("paper", "parchment")
        foxing = sat((.69*c.wash+.41*c.chip+.24*c.fine-.41)*3)
        color = tone(c.base, .97+.06*thread+c.grit*.77)
        if paper:
            color = paint(color, "92582f", (.32 if k == "parchment" else .10)*foxing)
        return color, .49+.052*thread+.018*c.fine, .88+.09*thread, 0.
    # 对称折枝花、八角星与小菱花。地毯双层织边，墙纸使用错列连续花枝。
    wall = k == "wallpaper"
    xx = x + (32*(index(y/64) % 2) if wall else 0)
    a, b = abs(xx % 64-32), abs(y % 64-32)
    diamond = a+b
    star = np.minimum(np.maximum(a, b), diamond*.71)
    petal = ((a-8)/5)**2 + ((b-12)/8)**2
    bud = (a < 1.65) & (b < 27)
    spray = (abs(petal-1) < .42) | bud | (diamond < 5)
    medallion = (abs(star-12) < 1.5) | (star < 5) | (abs(diamond-24) < 1.6)
    gilt = (spray | (abs(diamond-29) < 1.2)) if wall else medallion
    color = tone(c.base, .92 + .10*thread + c.grit)
    if not wall:
        border = np.minimum(to_edge(x/256), to_edge(y/256))*256
        band = (border > 6) & (border < 22)
        color = paint(color, "1d3643", .8*(band | (star < 11)))
        pearl = abs((a % 16)-8) + abs((b % 16)-8) < 5
        gilt = np.where(border <= 24, (abs(border-6)<2) | (abs(border-21)<2) | (band & pearl), gilt)
    color = paint(color, tone(rgb("dbaf63"), .94+c.grit+.13*thread), gilt)
    return color, .46+.12*gilt+.035*thread, .87+.06*thread-(.49 if wall else .1)*gilt, .72*gilt if wall else 0.


def metal(c):
    k = c.kind
    rough = dict(iron=.51, brass=.32, gold=.26, bronze=.42, copper=.36,
                 copperPatina=.41, rust=.56)[k]
    radius, _, facet = c.cells(22, 19)
    hammer = sat(1-2*radius)**2
    forging = .8 if k in ("iron", "rust") else .26
    streak = c.noise(6, 112, y=c.y + 2*c.wash)
    scratch = (streak > .65) & (c.chip > -.13)
    pits = c.fine+.45*c.chip < -.9
    relief = forging*(.08*facet-.17*hammer) - .055*scratch - .09*pits
    color = tone(c.base, .94+c.grit*1.35+relief+.18*scratch)
    roughness = rough+.10*c.fine+.09*hammer+.07*c.chip-.13*scratch
    threshold = dict(gold=1.25, iron=.74, brass=.64, copper=.51, bronze=.46,
                     copperPatina=-.23, rust=-.32)[k]
    corrosion = c.wash + .38*c.noise(13) + .23*c.chip + .15*c.fine + .22*pits
    scale = sat((corrosion-threshold)*4)
    undercoat = sat((corrosion-threshold+.29)*4)
    if k in ("iron", "rust"):
        oxide = rgb("ae552c")
        metal_rgb = rgb("645957")
    elif k == "gold":
        oxide, metal_rgb = rgb("875526"), c.base
    else:
        oxide = rgb("579387")
        metal_rgb = rgb("af663b") if k == "copperPatina" else c.base
    if k in ("rust", "copperPatina"):
        color = tone(metal_rgb, .94+c.grit+relief+.19*scratch)
    color = paint(color, "492e28", .59*undercoat)
    color = paint(color, tone(oxide, .94+2*c.grit+.25*c.fine), scale)
    return (color, .48+relief+.09*scale+.032*c.fine,
            blend(roughness, .84+.11*c.fine, scale), .94-.86*scale-.06*undercoat)


def mineral(c):
    """火山碎渣、雪粒、泥土和粉刷墙面。"""
    k = c.kind
    radius, _, tint = c.cells(19, 21, .9)
    pebble = sat((.28+.17*tint-radius)*7)
    granular = c.noise(57)
    dust = .36*c.wash+.24*c.noise(13)+.18*c.chip+.13*granular+.09*c.fine
    contrast = dict(snow=.16, soot=.45, ash=.31, cinder=.50, mud=.39,
                    frost=.17, moss=.48, plaster=.17, mortar=.27)[k]
    shape = dust + .18*c.wear
    rough = .87 + .075*c.fine + .07*granular
    if k in ("mud", "cinder", "moss", "mortar"):
        shape += pebble*(.59+.23*tint)
    if k == "frost":
        shape += .4*(abs(c.noise(5, 32)) < .12)
        rough -= .27
    if k == "mud":
        rough -= .54*sat(-3*dust-.29)
        shape = np.maximum(shape, -.34)
    color = tone(c.base, .96+contrast*shape)
    if k in ("snow", "frost"):
        color = paint(color, "98b7d4", sat(-1.25*dust))
    elif k == "moss":
        color = paint(color, "b3b952", sat(dust+.35*granular))
    elif k == "plaster":
        chip = sat((c.wash+.43*c.chip+.20*c.fine-.8)*4)
        color = paint(color, tone(rgb("b29e89"), .97+c.grit), chip)
        shape -= chip
    return color, .44+contrast*shape, rough, 0.


def vitreous(c):
    k = c.kind
    if k == "water":
        # 多尺度断续波脊，亮点与倒影交给运行时水面着色器。
        y = c.y + 3*c.noise(6) + 1.5*c.chip
        chop = c.noise(10, 34, y=y) + .45*c.noise(16, 61, y=y)
        crest = sat((chop-.63)*3)
        color = tone(c.base, .91+.07*c.wash+.055*chop+.085*crest)
        return color, .49+.09*chop+.025*crest, .15+.06*crest+.04*c.chip, 0.
    if k == "stainedGlass":
        x, y = (c.x+c.y)/32, (c.y-c.x)/32
        d = np.minimum(to_edge(x), to_edge(y))
        lead = d < .061
        panes = np.array([rgb(v) for v in ("8e405c", "d89048", "387586", "384b7b", "866493")])
        hue = (index(x)+2*index(y)) % 4
        hue = np.where((index(x)+index(y)) % 4 == 0, 4, hue)
        color = tone(panes[hue], 1.04+c.grit+.15*c.wash)
        rgb_out = paint(color, "3d3034", lead)
        alpha = np.where(lead, 255., 178. + 18.*sat(c.wash))
        return np.dstack((rgb_out, alpha)), .36+.28*lead+.04*c.chip, .21+.41*lead+.04*c.fine, .7*lead
    if k in ("crystal", "ice"):
        radius, edge, tint = c.cells(5, 6, .88)
        crack = sat(1-edge*39)
        color = tone(c.base, .94+.08*tint+.06*radius+c.grit*.65)
        color = paint(color, "faffff", crack)
        if k == "ice":
            alpha = np.clip(194. + 48.*crack + 14.*c.wash, 160., 255.)
            color = np.dstack((color, alpha))
        return color, .50+.048*tint-.11*crack+.014*c.fine, .16+.18*crack+.06*c.chip, 0.
    seeds = c.noise(11, 28)
    bubble = (seeds+.35*c.fine > 1.02)
    strength = .055 if k == "glass" else .025
    color = tone(c.base, .98+.05*c.wash+.09*bubble+c.grit*.40)
    if k == "glass":
        grime = sat(.35*c.wash + .35*c.chip)
        alpha = np.clip(104. + 42.*grime + 36.*bubble, 88., 196.)
        color = np.dstack((color, alpha))
    return color, .50+strength*(seeds+.3*bubble), .21+.08*c.chip+.14*bubble, 0.


def foliage(c):
    """聚簇着生的双面叶片或弯曲草叶。每片叶的局部笔触在环面上覆盖。"""
    grass = c.kind == "grass"
    n = c.n
    value, relief = np.zeros((2, n, n))
    occupied = np.zeros((n, n), dtype=bool)
    uniform = c.rng.uniform
    for _ in range(69 if grass else 105):
        x, y = uniform(0, n, 2)
        tint = uniform(-.21, .13)
        offset = uniform(-np.pi, np.pi)
        count = 11 if grass else 7
        for leaf in range(count):
            angle = offset + leaf*2*np.pi/count + uniform(-.33, .33)
            length = uniform(16, 36) if grass else uniform(9, 21)
            width = uniform(1.7, 3.9) if grass else uniform(3.1, 5.7)
            radius = int(np.ceil((length+width)*n/256))
            grid = np.arange(-radius, radius+1)
            ix, iy = np.meshgrid(int(x)+grid, int(y)+grid)
            dx = (ix+.5-x)*(256/n)
            dy = (iy+.5-y)*(256/n)
            if grass:
                t = -dy/length
                lean = uniform(-.68, .68)
                side = (dx-lean*length*t*(.42+.58*t))/width
                shape = 1-t
            else:
                ax, ay = np.cos(angle), np.sin(angle)
                t = (dx*ax+dy*ay)/length
                side = (dy*ax-dx*ay)/width - .18*t
                shape = 4*t*(1-t)
            mask = (t >= 0) & (t <= 1) & (abs(side) <= shape)
            coords = iy[mask] % n, ix[mask] % n
            midrib = abs(side[mask]) < .14
            face = side[mask] < 0
            value[coords] = (.66+tint+.35*t[mask]+.16*face+.17*midrib
                             + uniform(-.13, .12))
            relief[coords] = .44+.15*t[mask]+.08*midrib+.05*face
            occupied[coords] = True
    # 在透明部分保留同色基底和低起伏，缩小后不出现黑边。
    coords = index(c.y*n/256) % n, index(c.x*n/256) % n
    alpha = occupied[coords]
    color = tone(c.base, np.where(alpha, value[coords]+.62*c.grit, .85))
    color = paint(color, "b2bb56", sat(value[coords]-1)*.55)
    rgba = np.dstack((color, alpha*255))
    return rgba, np.where(alpha, relief[coords], .36), .77+.09*c.chip, 0.


FAMILIES = {
    masonry: "stone basalt brick sandstone granite weatheredStone wetCobble cobble",
    roof: "tile slate snowRoof terracotta",
    timber: "wood cedarWood darkWood lacquer herringbone",
    stems: "bark thatch bamboo",
    inlay: "wainscot shoji",
    marble: "marble obsidian checkerMarble",
    fabric: "paper parchment velvet carpet wallpaper",
    metal: "iron brass gold copper bronze copperPatina rust",
    mineral: "snow soot ash cinder mud frost moss plaster mortar",
    vitreous: "water glass light daylight crystal ice stainedGlass",
    foliage: "leaf grass",
}
DRAW = {kind: fn for fn, names in FAMILIES.items() for kind in names.split()}


# Kept in source so the atlas can be rebuilt in a checkout without design docs.
class Finish(NamedTuple):
    fallback: str
    color: str
    finish: str = ""   # inherit the weather response unless the surface changes
    scale: float = .42
    low: float = .65
    high: float = .90
    metal: float = 0
    glow: float = 0


V4 = {
    "retainAshlar": Finish("stone", "968572", "", .48, .34),
    "copingStone": Finish("marble", "d9c4a2", "", .32, .41, .82),
    "stairNosing": Finish("stone", "9a8975", "", .38, .45, .88),
    "mossJoint": Finish("moss", "797d53", "stone", .47, .38),
    "wetLine": Finish("wetCobble", "5c6764", "", .40, .24, .84),
    "saltCrust": Finish("sandstone", "d3b999"),
    "sootStreak": Finish("soot", "655047", "", .30),
    "snowSlush": Finish("snow", "c3d2de", "", .28, .42),
    "strataRock": Finish("granite", "817267", "", .42),
    "lichenRock": Finish("weatheredStone", "70766b", "", .36),
    "riverPebble": Finish("cobble", "796f65", "", .33, .41, .83),
    "tidalWet": Finish("tidalSand", "998772", "", .24, .38, .67),
    "iceCrack": Finish("ice", "7bb1c9", "", .29, .24, .48),
    "sandRipple": Finish("sandstone", "c8ae85", "earth", .25),
    "rootBark": Finish("bark", "754632", "", .50),
    "slateRoof": Finish("slate", "596975", "", .46, .55, .84),
    "clayRoofTile": Finish("terracotta", "b25435"),
    "cedarShingle": Finish("cedarWood", "9f6748", "tile"),
    "zincRoof": Finish("iron", "829196", "", .36, .37, .69, .72),
    "plasterLime": Finish("plaster", "dfd1b0", "", .27),
    "timberFrame": Finish("darkWood", "5d382c"),
    "boardwalk": Finish("wood", "996b46"),
    "washiPanel": Finish("shoji", "dfc494", "", .25, .62, .89, 0, .42),
    "lacquerRed": Finish("lacquer", "b73322", "", .23, .27, .49),
    "verdigrisCopper": Finish("copperPatina", "579585", "", .37, .37, .81, .77),
    "castIron": Finish("iron", "45444b", "", .43, .48, .78, .72),
    "rivetSteel": Finish("iron", "63666e", "", .45, .36, .72, .80),
    "copperPipe": Finish("copper", "be7145", "", .31, .28, .67, .81),
    "frostedGlass": Finish("glass", "bddce5", "", .20, .35, .62),
    "stainedAmber": Finish("stainedGlass", "e9a354", "", .28, .19, .64, .55, .60),
    "parquet": Finish("herringbone", "aa6c3d", "", .32, .52, .79),
    "terrazzo": Finish("tile", "bea691", "stone", .28, .48, .77),
    "ceramicTile": Finish("tile", "7bada5", "", .30, .33, .79),
    "glazedTile": Finish("kilnTile", "347e80", "", .39, .28, .58),
    "tatami": Finish("shoji", "c0ad70", "cloth", .32),
    "felt": Finish("velvet", "2f6952", "", .24, .76, .96),
    "leather": Finish("velvet", "773f2b", "", .31, .42, .80),
    "brocade": Finish("velvet", "832c40", "", .32, .49, .89),
    "linen": Finish("paper", "d9c6a0", "", .25),
    "bookSpines": Finish("parchment", "774339", "", .32, .45, .85),
    "canvas": Finish("paper", "c49d65", "", .29),
    "ropeHemp": Finish("thatch", "ad814d", "cloth"),
    "rattan": Finish("bamboo", "bf874e"),
    "aldenLoessWall": Finish("sandstone", "c69051"),
    "aldenPlinth": Finish("stone", "a2794b"),
    "aldenRoofOchre": Finish("terracotta", "b35d2c"),
    "aldenFloorSun": Finish("marble", "c2a37a", "", .22, .54, .79),
    "ashportTarGranite": Finish("granite", "556269", "", .44, .32, .87),
    "ashportBarnacle": Finish("tidalSand", "687773", "", .50, .29, .84),
    "ashportRoofZinc": Finish("iron", "5d7f88", "", .40, .35, .73, .70),
    "ashportFloorDeck": Finish("wood", "976b4e", "", .41, .29, .84),
    "velkIceBrick": Finish("ice", "89bdd6", "", .37, .24, .55),
    "velkRedLacquer": Finish("lacquer", "942523", "", .28, .29, .57),
    "velkRoofSnow": Finish("snowRoof", "c6d9e5", "", .39, .56, .90),
    "velkFloorGrate": Finish("iron", "5f4f4b", "", .43, .40, .74, .69, .36),
    "kalmorBasaltCol": Finish("basalt", "524749", "", .50),
    "kalmorSlagFoot": Finish("cinder", "454046", "", .44, .58, .91, 0, .16),
    "kalmorRoofIron": Finish("rust", "794637", "", .46, .42, .88, .66),
    "kalmorFloorPlate": Finish("iron", "534947", "", .45, .44, .80, .74),
    "sylvaneCarvedCedar": Finish("cedarWood", "934d2b"),
    "sylvaneMossFoot": Finish("moss", "675740", "", .34, .48),
    "sylvaneRoofBark": Finish("bark", "74492f", "tile", .48),
    "sylvaneFloorRing": Finish("wood", "ac7944", "", .38),
    "blackwellShale": Finish("slate", "535361", "stone", .37),
    "blackwellDampFoot": Finish("wetCobble", "505360", "", .35, .35, .82),
    "blackwellRoofSlate": Finish("slate", "454657", "", .45, .50, .82),
    "blackwellFloorCheck": Finish("checkerMarble", "a09b91", "", .28, .33, .78),
    "mornhallCutRock": Finish("granite", "766763", "", .50),
    "mornhallOreVein": Finish("obsidian", "463947", "stone", .48, .34, .86, .66),
    "mornhallRoofCage": Finish("iron", "655459", "", .48, .43, .83, .66),
    "mornhallFloorShale": Finish("slate", "68585a", "stone", .44),
    "yoimiIshigaki": Finish("granite", "817a71", "", .50),
    "yoimiBlackTile": Finish("slate", "384150", "", .43, .34, .70),
    "yoimiRedBrick": Finish("brick", "9f4735"),
    "yoimiFloorTatamiEdge": Finish("shoji", "bb9d64", "cloth", .32),
}
V4_ALPHA = {"frostedGlass", "stainedAmber"}


def wave(t):
    return np.sin(2*np.pi*t)


def line(t, width):
    return sat(1.5-to_edge(t)/width)


class Layer:
    """Paint and carve with the same mask. Polish maps to the lower roughness bound."""
    def __init__(self, c):
        self.c = c
        self.x, self.y = c.x/256, c.y/256
        self.color = tone(c.base, 1 + .68*c.grit)
        self.h = .04*c.wash + .027*c.chip + .016*c.fine
        self.polish = .26 + .19*c.wash + .12*c.chip - .13*c.fine
        self.metal = np.full_like(c.x, float(V4[c.kind].metal > 0))
        self.glow = self.alpha = None

    def mark(self, mask, pigment=None, relief=0., polish=None, metal=None):
        amount = sat(mask)
        if pigment is not None:
            self.color = paint(self.color, pigment, amount)
        self.h += relief*amount
        if polish is not None:
            self.polish = blend(self.polish, polish, amount)
        if metal is not None:
            self.metal = blend(self.metal, metal, amount)

    def shade(self, amount):
        self.color *= (1+amount)[..., None]

    def joint(self, distance, depth=.43, width=2.4, mortar="38313a"):
        c = self.c
        d = (distance-.52*c.chip-.65*c.wear)/width
        cut = sat(1.23-d)
        self.mark(cut*.87, mortar, -depth, .06)
        self.shade(.12*sat(1.25-abs(d-1.32)*2)*(.8+.37*c.fine))
        return cut


def stonework(s):
    c, x, y = s.c, s.x, s.y
    k = c.kind
    sizes = dict(retainAshlar=(5, 9), copingStone=(4, 5), stairNosing=(3, 12),
                 mossJoint=(6, 11), wetLine=(4, 7), aldenLoessWall=(6, 12),
                 aldenPlinth=(4, 8), ashportTarGranite=(5, 6), ashportBarnacle=(4, 9),
                 velkIceBrick=(7, 10),
                 mornhallCutRock=(3, 5), yoimiRedBrick=(10, 19))
    if k == "yoimiIshigaki":
        d, crown, tint = _basalt_hex(c, 6, 8, .18)
        s.h += .28*crown + .095*tint
        s.shade(.19*tint + .13*crown + .075*c.chip)
        s.joint(d, .57, 3.3)
        s.mark((d < 4)*sat(.2+.9*c.wash+.36*c.fine), "778346", .18)
        return
    cols, rows = sizes[k]
    u, v, i, j, w = c.courses(cols, rows, .14, 1.4 if rows < 12 else .72)
    tint = c.rng.uniform(-1, 1, (rows, cols))[j, i]
    dx, dy = to_edge(u)*w, to_edge(v)*256/rows
    d = np.minimum(dx, dy) - .48*sat(4-dx-dy)
    s.h += .085*tint + .05*wave(v*.5)
    s.shade(.15*tint+.07*(.5-v))
    if k == "aldenLoessWall":
        erosion = c.noise(8, 42, y=c.y+2*c.wash)
        s.shade(.115*erosion)
        s.mark(sat(.36+c.wash-.35*erosion), "d8a663", .08)
    if k == "mornhallCutRock":
        tool = sat(wave(x*34+y*11+.18*c.wash)-.22)*sat(.32+v+.51*c.chip)
        s.mark(tool, "493b3b", -.21)
        s.mark((c.fine>.69)*sat(.6+c.wash), "e7bd79", .075)
    mortar = dict(yoimiRedBrick="d3ad83", velkIceBrick="4182a6",
                  aldenLoessWall="955733", aldenPlinth="563627").get(k, "34313a")
    gap = s.joint(d, .44, 1.85 if rows > 12 else 2.85, mortar)
    if k in ("stairNosing", "copingStone", "aldenPlinth"):
        nose = sat(1-abs(v-.77+.024*c.chip)*7)*(1-gap)
        wear = nose*sat(.84+c.wash+.21*c.fine)
        s.mark(wear, "fbe7bd", -.09, 1)
        if k == "aldenPlinth":
            groove = (line(v-.32,.06)+line(v-.53,.04))*(j%3==1)
            s.mark(groove, "6a4022", -.18)
        elif k == "copingStone":
            s.mark(line(x*3+y*2+.23*c.wash+.05*c.chip,.035), "ab825f", -.04)
    elif k == "velkIceBrick":
        s.mark((dy<4)*(v>.5)*(1-gap), "d8fbff", .12, .8)
        s.mark(sat(.3+c.noise(48,5)+.35*c.fine)*.45, "def8fc", .04)
    elif k == "ashportTarGranite":
        tar = sat(.8*gap+.62*c.noise(22,4)-.4*c.wash+.18)
        s.mark(tar, "282c38", .08, 1)
        s.mark((c.fine>.68)*(1-tar), "b9c1c0", .06)
    elif k == "mossJoint":
        moss = sat(1.15-.23*d+c.wash+.38*c.chip)
        s.mark(moss, tone(rgb("71813a"), 1+.31*c.fine+.24*c.chip), .35, .13)
        s.mark(gap*(1-moss), "263436", 0, .96)
    elif k in ("retainAshlar", "wetLine", "ashportBarnacle"):
        tide = wave(y+.024*c.wash+.011*c.chip)
        damp = sat(.53+1.9*tide+.25*c.chip+.35*c.noise(40,5))
        if k == "retainAshlar":
            damp *= sat(1.36*gap+.23*c.wash)
        else:
            s.mark(sat(1-abs(tide+.26)*8)*sat(.69+c.chip), "b2ba8b", .08)
        s.mark(damp, "344744", -.025, .93)
        if k == "ashportBarnacle":
            r, border, _ = c.cells(27, 24, .89)
            colony = sat(.53+c.wash+.74*tide)*sat(border*18)
            s.mark(colony*sat(2-r*4.8), "d6c39d", .37, .23)
            s.mark(colony*(r<.16), "51443e", -.29)


def fracture_planes(c, count, stretch, dip):
    """在环绕坐标中散布岩块。各块同向倾斜，裂隙以相邻两面的距离差塑形。"""
    x = c.x + 5*c.noise(6, 4) + 1.5*c.chip
    y = c.y + 6*c.wash + 1.2*c.noise(19, 13) + .62*c.fine
    nearest = second = np.full_like(x, np.inf)
    tint = local = np.zeros_like(x)
    for u, v, t in c.rng.random((count, 3)):
        dx = (x - u*256 + 128) % 256 - 128
        dy = (y - v*256 + 128) % 256 - 128 + dip*dx
        d = dx**2 + (dy*stretch)**2
        closer = d < nearest
        tint = np.where(closer, 2*t-1, tint)
        local = np.where(closer, dy, local)
        second = np.minimum(second, np.maximum(nearest, d))
        nearest = np.minimum(nearest, d)
    return (np.sqrt(second)-np.sqrt(nearest)) / (1+stretch), tint, local


def outcrop(s):
    c, k = s.c, s.c.kind
    # 数量、展宽比、倾角斜率。页岩薄碎，苔岩钝厚，潮湿石脚保留较长的承压面。
    shape = {"strataRock": (44, 1.84, .27), "blackwellShale": (82, 3.1, -.19),
             "lichenRock": (38, 1.24, .42), "blackwellDampFoot": (53, 2.1, .08)}
    gap, tint, face = fracture_planes(c, *shape[k])
    weather = .26*c.noise(4, 3) + .23*c.wash + .73*c.noise(9, 11) + .42*c.chip
    flake, hair, pigment = c.cells(12, 17, .98)
    shale = k == "blackwellShale"
    # 层理止于断口，局部剥落。只在风化较浅的区域留下深缝，避免整圈描边。
    beds = c.noise(7, 62 if shale else 39, y=face+3*c.wash+.8*c.chip)
    bevel = sat(1-gap/5)
    crack = sat(1.24-.81*gap)*sat(.51-.58*weather+.31*c.fine)
    splinter = sat(.8-14*hair)*sat(.3+bevel-.6*weather+.33*c.chip)
    facet = .24*tint + .32*pigment + .17*weather + .36*beds - .18*np.clip(face/15, -1, 1)
    s.color = c.base + facet[..., None]*[32, 29, 26] + c.fine[..., None]*7
    s.h += .19*facet - .12*bevel + .052*beds
    s.mark(crack, "443d3b" if k=="strataRock" else "292c36", -.25, .07)
    s.mark(splinter, "3b363b", -.14, .11)
    if k in ("strataRock", "blackwellShale"):
        cleavage = sat(2.7*beds-.72+.42*c.fine)*sat(.3+.43*pigment-.2*weather)
        chip = sat(1.55-flake*4)*sat(pigment+.48*c.wash-.13)
        s.mark(cleavage, "807d88" if shale else "ad9a83", .12, .52)
        s.mark(chip, "636775" if shale else "958374", .13)
        s.mark(sat(-2*beds-.87)*sat(.35+weather), "39353d" if shale else "5c4944", -.11)
    elif k == "lichenRock":
        # 地衣沿细裂和渗水凹处成片蔓延，边缘断续，不给每块石面都染上黄绿。
        bloom = .61*weather + .41*bevel + .37*pigment + .42*c.fine
        s.mark(sat(1.6*bloom-.13), "53604a", .07, .13)
        s.mark(sat(2*bloom-.94)*sat(.83+c.chip), "7f8763", .09, .09)
        s.mark(sat(.88-6*abs(bloom-.76))*sat(c.fine+c.chip), "a0a278", .04)
    else:
        seep = c.noise(25, 5, x=c.x+4*c.wash+1.5*c.chip)
        stain = .52*weather + .53*seep + .44*bevel + .21*c.fine
        wet = sat(.23+1.08*stain)
        s.mark(wet*.76, "2e3943", -.04, .94)
        s.mark(sat(.8-5*abs(stain-.21))*sat(.19+c.chip), "707476", .035, .41)
        moss = sat(1.6*stain+.82*pigment+.62*c.chip-.93)
        s.mark(moss, "48584d", .09, .29)
        s.mark(moss*sat(c.fine+.45*c.chip), "6a714f", .07, .17)


def forest_floor(s):
    c = s.c
    clod, edge, tint = c.cells(22, 21, .97)
    soil = .28*c.noise(4, 3) + .27*c.wash + .33*tint + .35*c.chip + .28*c.fine
    s.color = c.base + soil[..., None]*[21, 19, 16]
    s.h += .1*soil - .06*clod
    s.mark(sat(1-16*edge)*sat(.35-soil), "423933", -.09)
    moss = sat(.38+.72*c.noise(6, 7)+.52*c.chip+.34*c.fine+.26*soil)
    s.mark(moss, tone(rgb("62683f"), 1+.18*c.fine+.13*c.chip), .1, .15)

    # 局部露出断续的侧根，中心略高，根梢收细并埋进苔土。
    for x, y, turn in ((34, 19, .7), (215, 144, 2.9), (74, 246, -1.23)):
        dx, dy = (c.x-x+128)%256-128, (c.y-y+128)%256-128
        u = dx*np.cos(turn)+dy*np.sin(turn)
        v = dy*np.cos(turn)-dx*np.sin(turn)
        bend = 3*wave(u/49)+2*c.wash+.54*c.chip
        width = 2.7-.027*u
        trunk = sat(width-abs(v-bend))*sat((u+4)/10)*sat((67-u)/15)
        twig = sat(1.84-abs(v-bend*.63-(u-21)*.65))*sat((u-21)/6)*sat((49-u)/9)
        root = np.maximum(trunk, twig)*sat(1.12-.85*moss+.28*c.chip)
        s.mark(root, "93734f", .16, .34)

    # 半卷叶片的一侧受光，另一侧沾泥；小叶群随风散落。
    litter = ("9c874d", "89683e", "95874b", "694b36", "777644")
    for _ in range(22):
        ox, oy = c.rng.uniform(0, 256, 2)
        for _ in range(c.rng.integers(2, 6)):
            x, y = c.rng.normal((ox, oy), 11)
            a = c.rng.uniform(0, 2*np.pi)
            dx, dy = (c.x-x+128)%256-128, (c.y-y+128)%256-128
            u = (dx*np.cos(a)+dy*np.sin(a))/c.rng.uniform(5, 10)
            v = (dy*np.cos(a)-dx*np.sin(a))/c.rng.uniform(2.6, 4.5) + .5*u*u
            leaf = sat((1-abs(v)-abs(u)**1.45)*4)
            s.mark(leaf, c.rng.choice(litter), .095, .29)
            s.shade(leaf*np.where(v>0, -.12, .08))


def deposits(s):
    c, k = s.c, s.c.kind
    # 风堆、潮沟与砾滩各自有连续的底色，只有局部露出细节。
    bank = .23*c.noise(4, 3) + .25*c.wash + .71*c.noise(11, 8) + .46*c.noise(18, 15)
    grain = .43*c.chip + .37*c.fine
    s.h *= .49
    s.h += .078*bank
    if k == "riverPebble":
        r, gap, tint = c.cells(16, 20, .99)
        bed = sat(.66+.45*bank+.29*c.chip)
        stone = sat(12*gap)*sat((.49-r+.1*tint)*10)*bed
        s.color = c.base + (12*bank+14*grain)[..., None]
        s.mark(stone, tone(rgb("898176"), 1+.19*tint+.13*(.4-r)), .1, .53)
        s.mark(stone*sat(.26-tint), "67686a", .02, .62)
        s.h += .18*stone*(.5-r)
        s.mark(sat(1-18*gap)*bed*.54, "514a48", -.1, .74)
        return

    if k == "snowSlush":
        drift = c.noise(5, 15, y=c.y+14*c.wash+2.2*c.chip)
        crust = c.noise(19, 27)
        shelf = .53*bank + .38*drift + .35*grain + .42*crust
        s.color = c.base + shelf[..., None]*[18, 15, 12] + grain[..., None]*6
        s.h += .066*drift + .041*crust
        s.mark(sat(1.14*shelf+.14), "dfe7ee", .12, .13)
        s.mark(sat(-1.42*shelf-.39)*sat(.61+crust), "a7b9c9", -.11, .71)
        s.mark(sat(.89-5*abs(shelf-.06))*sat(.29+c.chip), "dbe5e9", .06)
        return

    wet = k == "tidalWet"
    flow = c.y + 11*c.noise(4, 4) + 1.4*c.chip
    ridge = c.noise(6, 38, y=flow) + .43*c.noise(12, 72, y=flow) + .17*c.fine
    ripple = ridge*sat(.47+.33*c.wash-.34*bank)
    s.color = c.base + (9*bank+13*grain+13*ripple)[..., None]
    s.h += .082*ripple + .045*grain
    if wet:
        # 湿砂靠反光表现湿度，让水膜顺着短潮沟积聚，以免成片积水连成棋盘。
        pool = .29*bank+.49*grain+.54*ridge+.41*c.noise(15, 26, y=flow)
        s.mark(sat(.37-pool), "77766d", -.064, .92)
        rim = sat(.91-4*abs(pool+.24))*sat(.36+c.chip-.4*ridge)
        s.mark(rim, "ada38b", .06, .47)
    else:
        s.mark(sat(.79-ridge)*sat(-.25-bank+.45*grain), "b29976", -.046, .55)
        s.mark(sat(1.7*ripple-.43), "e0c797", .07, .19)
    s.mark(sat(2*c.fine+c.chip-1.54), "786b5b" if wet else "a08664", .046, .16)


def geology(s):
    c, x, y = s.c, s.x, s.y
    k = c.kind
    clouds = c.noise(3)+.51*c.wash+.26*c.chip
    if k=="kalmorSlagFoot":
        # Broken shelves of cooled basalt. Only the recess under a shelf holds embers.
        fold = y+.032*wave(x)+.026*c.wash+.009*c.chip
        c.y = fold*256
        c.x = c.x+12*c.noise(5,4)+4*c.chip
        u,v,i,j,w = c.courses(4,7,.29,3.2)
        tint = c.rng.uniform(-1,1,(7,4))[j,i]
        layers = c.noise(6,56)
        foot = (1-v)*256/7
        edge = np.minimum(np.minimum(u,1-u)*w, np.minimum(foot,v*256/7))
        s.shade(.17*tint+.12*layers+.18*(.5-v))
        s.h += .14*tint+.08*layers+.13*(.5-v)
        s.mark(sat(.55+clouds)*sat(layers+.23*c.fine), "755346", .035, .28)
        s.mark(c.wear*(layers<.15), "342f34", -.09, .06)
        s.joint(edge,.32,3.2,"211e27")
        ember = sat(1.4-foot*.61)*sat(1.3*clouds-.25+.32*c.fine)
        s.mark(ember,"8b3727",0,.06)
        s.glow = ember[...,None]*[132,32,13]
    elif k in ("iceCrack", "mornhallOreVein"):
        ice = k == "iceCrack"
        c.x = c.x + 8*c.wash
        c.y = c.y + 10*wave(x)+3*c.chip
        r, gap, tint = c.cells(5 if ice else 8, 6 if ice else 12, .97)
        _, hair, _ = c.cells(14, 21, .91)
        vein = sat(1.15-19*gap+.22*c.fine)
        split = sat(1-24*hair)*sat(1.45-gap*6+.6*c.chip)
        s.h += .16*tint+.12*r
        s.shade(.14*tint+.085*wave(x*6+y*8+c.wash*.33))
        if ice:
            s.mark(sat(1-gap*7), "436f9e", -.08, .93)
            s.mark(vein+split*.81, "edffff", -.12, .09)
            s.mark((c.fine>.7)*sat(clouds+.22), "c5f6ff", .02)
        else:
            s.mark(sat(1.4-gap*10), "27232f", -.31, .12)
            ore = sat(vein+split)*sat(.89+.43*clouds+.36*c.fine)
            s.mark(ore, tone(rgb("da9b47"),1+.22*c.fine+.15*c.chip), .23, .96)
            s.metal = ore
    elif k=="mornhallFloorShale":
        c.x, c.y = c.x+c.y, c.y-c.x
        rows = 9
        u, v, i, j, w = c.courses(4, rows, .26, 2.1)
        tint = c.rng.uniform(-1,1,(rows,4))[j,i]
        plane = c.noise(7,58,y=c.y+1.4*c.chip)
        s.h += .14*tint+.11*plane+.22*v
        s.shade(.21*tint+.14*plane+.16*(v-.5))
        s.joint(np.minimum(to_edge(u)*w,to_edge(v)*256/rows),.32,1.85,"28232c")
        s.mark((i%3==1)*line(v-.3,.042)*sat(.72+clouds), "c19364", .06)
    elif k in ("terrazzo","saltCrust"):
        count = 38 if k=="terrazzo" else 13
        r, gap, tint = c.cells(count,count+3,.94)
        if k=="terrazzo":
            for n, col in enumerate(("604d51","eedabc","a05642","637771","ebbd7d")):
                s.mark((index(2.5*(1+tint))==n)*sat(7*gap-.38)*sat(.55+c.chip),col,.045,.81)
            s.joint(128*np.minimum(to_edge(2*x),to_edge(2*y)),.16,1.5,"725740")
        else:
            s.mark(sat(.47+clouds+5*gap-.44*r),"f6ead3",.11)
            s.mark(sat(1-13*gap)*sat(.43-clouds),"986748",-.12)
    elif k=="kalmorBasaltCol":
        u = x*7+.06*c.wash+.016*c.chip
        v = y*2+.34*((index(u)%7)%3)+.13*c.wash
        facet = np.floor(to_edge(u)*6)/3
        s.h += .52*facet
        s.shade(.37*(facet-.5)+.13*c.noise(49,6))
        s.joint(np.minimum(to_edge(u)*36,to_edge(v)*123),.6,3,"211a25")
    else:
        drip = c.noise(46,5,x=c.x+1.8*c.wash)
        if k=="sootStreak":
            stain = sat(.42+.63*clouds+.49*drip+.13*c.fine)
            s.mark(stain, "24232b", .065)
            s.mark(sat(-clouds-.36)*(.45+.39*drip),"bd7550",-.05)
        else:
            plaster = c.noise(11,37,y=c.y+4*c.wash)
            _, gap, _ = c.cells(5,5,.92)
            s.shade(.055*plaster)
            s.mark(sat(.26-clouds+.22*plaster),"cfb993",-.08)
            s.mark(sat(1-33*gap)*sat(clouds+.14),"967451",-.14)


def shingles(s):
    c, x, y = s.c, s.x, s.y
    k = c.kind
    cols, rows = dict(slateRoof=(10,12), blackwellRoofSlate=(8,9),
                      clayRoofTile=(13,9), glazedTile=(11,8), yoimiBlackTile=(8,10),
                      aldenRoofOchre=(12,10), cedarShingle=(13,8),
                      sylvaneRoofBark=(7,6), velkRoofSnow=(9,7))[k]
    barrel = k in ("clayRoofTile","glazedTile","yoimiBlackTile")
    if barrel:
        u = fraction(x*cols+.012*c.wash)
        shift = .26 if k=="yoimiBlackTile" else .09
        course = y*rows-shift*wave(u+.25)
        i, j = index(x*cols)%cols, index(course)%rows
        v, width = fraction(course), 256/cols
        roll = wave(u+.25)
        if k=="yoimiBlackTile":
            roll = 2*sat(roll)-.91
        s.h += .32*roll
        s.shade(.21*roll)
        s.mark(sat(1-abs(roll-.74)*5)*.52,"f5d58e" if k=="clayRoofTile" else "91c5c8",.04,.93)
    else:
        u, v, i, j, width = c.courses(cols, rows, .105, .71)
        if k in ("aldenRoofOchre","blackwellRoofSlate"):
            clip = abs(u-.5)
            curve = clip**2*1.53 if k=="aldenRoofOchre" else np.maximum(0,clip-.27)*1.45
            v = fraction(v+curve)
        if k in ("cedarShingle","sylvaneRoofBark"):
            streak = c.noise(62,7,x=c.x+2.6*c.wash)
            s.shade(.21*streak)
            s.h += .15*streak
            s.mark(sat(.24-streak)*sat(4*v-2.3),"442d29",-.13)
        s.joint(to_edge(u)*width,.3,1.9)
    tint = c.rng.uniform(-1,1,(rows,cols))[j,i]
    s.h += .46*v+.073*tint
    s.shade(.34*(v-.5)+.15*tint)
    s.joint(to_edge(v)*256/rows,.27,2.0,"302331")
    s.shade(.22*sat(1-abs(v-.84)*11))
    if k=="velkRoofSnow":
        snow = sat(.52+c.noise(4,6)+.34*c.wash+.27*c.chip-.3*v)
        s.shade(-.25*(1-snow))
        s.mark(snow,tone(rgb("ecf5fc"),1+.3*c.grit),.46,.13)
        s.mark((v>.82)*sat(c.fine+.14)*snow,"ffffff",.15)
    if k=="sylvaneRoofBark":
        s.mark(sat(c.wash+.42*c.chip+.28*c.fine-.13),"7e873b",.18)


def joinery(s):
    c, x, y = s.c, s.x, s.y
    k = c.kind
    if k=="rootBark":
        axis = 5*x+.39*wave(y)+.31*c.wash+.079*c.chip
        ridge = wave(axis-.22)+.32*wave(3*axis+.17*c.wash)
        furrow = c.noise(68,9,x=c.x+5*wave(y)+4*c.wash)
        s.h += .27*ridge+.15*furrow
        s.shade(.16*ridge+.21*furrow)
        s.mark(line(axis,.065),"34212a",-.31)
        return
    if k=="sylvaneFloorRing":
        r, gap, tint = c.cells(3,3,.63)
        ring = wave(11*r+.58*tint)
        s.shade(.16*tint+.14*ring)
        s.h += .064*ring
        s.mark(sat(1-r*9),"623021",-.11)
        s.mark(sat(1-gap*12),"634029",.03)
        s.joint(gap*84,.41,3.3)
        return
    if k=="parquet":
        # Basket parquet with a mitred dark fillet around each square.
        a,b = (x+y)*3,(y-x)*3
        turn = (index(a)+index(b))%2==0
        u,v = np.where(turn,a,b),np.where(turn,b,a)
        bound = np.minimum(to_edge(a),to_edge(b))*60
        tone_id = wave((index(v*5)+index(u)*2)%3/3)
        grain = c.noise(5,103,x=u*256,y=(v+.009*c.wash)*256)
        s.shade(.14*tone_id+.12*grain)
        s.joint(np.minimum(to_edge(v*5)*12,bound),.18,1.49,"5e2e1b")
        s.mark(bound<4,"67351f",.04)
        s.mark(bound<1.4,"d7ad65",-.02)
        return
    boards = dict(ashportFloorDeck=(2,14),boardwalk=(3,10),timberFrame=(2,6),
                  velkRedLacquer=(1,8),lacquerRed=(2,4),sylvaneCarvedCedar=(2,4))
    cols, rows = boards[k]
    if k in ("velkRedLacquer","sylvaneCarvedCedar","timberFrame"):
        c.x,c.y = c.y,c.x
    u,v,i,j,w = c.courses(cols,rows,.14,.38)
    dx,dy = to_edge(u)*w,to_edge(v)*256/rows
    kx, ky, span = c.rng.uniform(.2,.8,(3,rows,cols))[:,j,i]
    knot = np.hypot((u-kx)*w*.44, (v-ky)*256/rows)/(span*1.6)
    grain = c.noise(7,91,y=c.y+2.1*c.wash+4*sat(1-knot/16))
    grain += wave(knot*.22)*sat(1-knot/14)
    s.shade(.15*grain+.12*c.rng.uniform(-1,1,(rows,cols))[j,i])
    s.h += .063*grain
    if k in ("lacquerRed","velkRedLacquer"):
        s.mark(.38+.24*c.wash, c.base, .03,.7)
        s.mark(sat(.45-c.chip-.29*c.fine)*sat(1-dy/5),"d78244",-.08,.13)
        if k=="velkRedLacquer":
            frost = line(v-.5,.022)*sat(wave(8*x)+.49)
            s.mark(frost,"efb063",.09)
    if k=="timberFrame":
        brace = np.minimum(to_edge(2*x),to_edge(2*y))
        field = (brace>.061)&(abs(to_edge(x)-to_edge(y))>.035)
        s.mark(field,tone(rgb("e8cc95"),1+.72*c.grit),-.32)
        s.mark((brace<.035)&(to_edge(4*x+4*y)<.036),"36242a",.1)
        return
    if k=="sylvaneCarvedCedar":
        stem = (v-.5)*64
        a = fraction(u*4)
        leaf = abs(abs(stem)-9*wave(.5*a))
        vine = sat(1-abs(stem)*.5)+sat(1-leaf*.42)
        s.mark(vine,"572b20",-.26)
        s.mark(sat(1-abs(leaf-3)*.75)*(abs(stem)<10),"e7a052",.12)
    s.joint(np.minimum(dx,dy),.35,2.2,"362226")
    if k in ("boardwalk","ashportFloorDeck"):
        stud = np.hypot(dx-6,dy-5)
        s.mark(stud<2.45,"3e3230",-.19)
        s.mark(stud<1.48,"957762",.22)
        if k=="ashportFloorDeck":
            s.mark(sat(.4+c.wash+.11*c.chip)*.58,"45525b",-.06,.96)
            s.mark(dy<1.21,"211e29",-.16)
            s.mark((dy>2)&(dy<4)&(c.fine<.42),"d09d60",.02)


def metalwork(s):
    c, x, y = s.c, s.x, s.y
    k = c.kind
    streak = c.noise(46,5,x=c.x+c.wash)
    oxide = sat(c.wash+.41*c.chip+.29*streak+.17*c.fine)
    s.shade(.095*streak+.08*c.fine)
    if k=="verdigrisCopper":
        s.mark(sat(.58-oxide*1.62-.31*c.chip),"b76b3d",.09,.89)
        s.mark(oxide,"81b19a",.15,.07,0)
        s.mark(line(x*4,.028),"365855",.28)
        return
    if k=="copperPipe":
        joint = to_edge(y*3)*85
        s.shade(.14*wave(x*4))
        s.mark(oxide*sat(1-joint/23),"507f72",.11,.07,0)
        s.mark(joint<8,"834131",.23,.44)
        s.mark((joint<5)&(joint>2),"efa55e",.16,.9)
        return
    if k=="castIron":
        relief = line(4*x,.066)+line(4*y,.066)
        r = np.hypot(to_edge(x*4),to_edge(y*4))
        s.mark(relief,"2e2832",.24)
        s.mark(abs(r-.32)<.041,"726364",.18,.71)
        s.mark(oxide*.69,"784a37",.056,.08,0)
        return
    cols, rows = dict(zincRoof=(5,2),ashportRoofZinc=(4,3),kalmorRoofIron=(3,4),
                      rivetSteel=(4,4),kalmorFloorPlate=(3,3),
                      velkFloorGrate=(4,4),mornhallRoofCage=(4,2))[k]
    dx, dy = to_edge(x*cols)*256/cols, to_edge(y*rows)*256/rows
    edge = np.minimum(dx,dy)
    s.mark(oxide, "9a5434" if k!="ashportRoofZinc" else "46928c", .09,.07,0)
    if k in ("velkFloorGrate","mornhallRoofCage"):
        warm = k=="velkFloorGrate"
        lattice = np.minimum(to_edge(x*20),to_edge(y*12 if warm else y*20+x*4))
        slot = sat((lattice-.12)*10)*sat((edge-4)*.6)
        s.mark(slot,"201a28",-.54,.07,0)
        if warm:
            heat = slot*sat(.38+.35*wave(3*y)+.46*c.wash+.21*c.chip)
            s.mark(heat,"db6332",0,.24)
            s.glow = heat[...,None]*[193,76,26]
        else:
            s.mark((dx<4)|(dy<6),"926a4e",.22,.67)
    elif k=="kalmorFloorPlate":
        crosses = (index(x*16)+index(y*16))%2==0
        a,b = fraction(16*x)-.5,fraction(16*y)-.5
        tread = np.hypot(a+b*np.where(crosses,1,-1),.35*b)
        s.mark((tread<.17)&(edge>5),"9d8163",.27,.83)
    elif k in ("zincRoof","ashportRoofZinc","kalmorRoofIron"):
        if k!="zincRoof":
            flute = wave(x*(20 if k=="ashportRoofZinc" else 12))
            s.h += .17*flute
            s.shade(.16*flute)
        s.mark(dx<3,c.base*1.35,.38,.71)
        s.mark(dy<4,c.base*.69,.18,.32)
        if k=="kalmorRoofIron":
            s.mark(sat(.35+c.wash+.42*streak),"a34b28",.07,.04,0)
    s.joint(edge,.32,1.79,"29232e")
    rivet = np.hypot(dx-6,dy-6)
    s.mark(rivet<3.6,"2b232c",-.12)
    s.mark(rivet<2.63,"b39a76",.43,.9,1)


def panes(s):
    c, x, y = s.c, s.x, s.y
    if c.kind=="stainedAmber":
        a, b = fraction(x*4)-.5, fraction(y*4)-.5
        r, theta = np.hypot(a,b), np.arctan2(a,b)
        petal = r-.29-.086*np.cos(theta*4)
        lead = (abs(petal)<.025)|(abs(r-.105)<.024)
        lead |= (np.minimum(abs(a),abs(b))<.018)&(r>.11)
        lead |= (abs(abs(a)+abs(b)-.72)<.029)|(abs(r-.45)<.018)
        s.mark(petal<0,"ec7829",.03)
        s.mark(r<.11,"ffda73",.08)
        s.mark(r>.45,"376478",.07)
        s.mark(abs(a)+abs(b)>.72,"a93f28",.03)
        s.shade(.13*c.wash+.085*c.chip)
        s.mark(lead,"342735",.26,.03)
        s.metal = lead
        s.alpha = np.where(lead,255,192+26*c.wash)
        s.glow = s.color*(~lead)[...,None]*[.67,.64,.60]
    elif c.kind=="washiPanel":
        border = np.minimum(to_edge(4*x)*64,to_edge(2*y)*128)
        grid = np.minimum(to_edge(16*x)*16,to_edge(8*y)*32)
        slat = (border<3.5)|(grid<1.2)
        s.shade(.052*c.noise(11,96)+.074*wave(2*y))
        s.mark(slat,"6f3823",.25,.56)
        s.mark(border<2,"482b27",.14,.77)
        s.glow = s.color*(~slat)[...,None]*[.65,.56,.38]
    else:
        frost = sat(.2+.56*c.wash+.41*c.fine+.28*c.chip)
        s.mark(frost,"eef7fd",.075,.06)
        s.mark(line(x*16,.12)*.34,"719cb8",-.12,.81)
        s.alpha = 146+82*frost+11*c.fine


def mosaic(s):
    c, x, y = s.c, s.x, s.y
    k = c.kind
    if k=="aldenFloorSun":
        # One flush medallion per four metres. Stop the stone joints at its rim.
        a,b = fraction(x)-.5,fraction(y)-.5
        r, theta = np.hypot(a,b),np.arctan2(b,a)
        joint = np.minimum(to_edge(x*4),to_edge(y*4))*64
        s.joint(np.where(r>.268,joint,8),.085,1.65,"987656")
        s.mark(r<.266,"b58b5e",.014,.4)
        s.mark(r<.224,"aa6e4d",.012,.46)
        ray = (1+np.cos(12*theta))*.5
        sun = .078+ray**2*(.111+.019*np.cos(6*theta))
        s.mark(r<sun,"e7bd78",.027,.67)
        s.mark(abs(a)+abs(b)<.046,"d29a5b",-.012,.55)
        s.mark(abs(a)+abs(b)<.028,"edc881",.012,.67)
        s.mark(abs(r-.071)<.006,"af754e",-.031)
        s.mark(abs(r-.232)<.005,"926243",-.032)
        s.mark(abs(r-.257)<.005,"d7ad70",.015,.63)
        s.mark((abs(r-.244)<.009)&(np.cos(24*theta)>.71),"e6bd7c",.016,.7)
        s.shade(.046*c.noise(18,6)+.03*c.fine)
    elif k=="blackwellFloorCheck":
        u,v = (x+y)*5,(y-x)*5
        light = (index(u)+index(v))%2==0
        s.mark(~light,"605e6b",.024)
        edge = np.minimum(to_edge(u),to_edge(v))*36
        worn = sat(1.15-edge*.21+.5*c.chip+.31*c.fine)
        s.mark(worn*.56,"867e79",-.07,.24)
        vein = line(4*x+7*y+.51*c.wash+.08*c.chip,.043)
        s.mark(vein*.43,"baa991",.014)
        corner = to_edge(u)+to_edge(v)
        s.mark(corner<.2,"a98a62",-.04,.77)
        s.mark(corner<.105,"534e59",.04)
        s.shade(.072*c.chip+.064*c.wash+.038*c.fine)
        s.joint(edge,.17,1.45,"514854")
        wet = sat(.23+.85*c.noise(4,7)-.39*c.wash+.23*c.chip)
        s.mark(wet*.85,None,0,.96)
        s.shade(-.16*wet)
    else:
        a,b = abs(fraction(x*8)-.5),abs(fraction(y*8)-.5)
        petal = np.hypot(a-.18,b-.18)
        s.mark(petal<.18,"39777e",.09,.87)
        s.mark(petal<.087,"efe4b4",.06,.82)
        s.mark(a+b<.23,"d59b59",.095,.93)
        s.mark(a+b>.78,"285667",.036)
        s.shade(.11*c.wash)
        s.joint(32*(.5-np.maximum(a,b)),.29,1.9,"dbc296")


def textile(s):
    c, x, y = s.c, s.x, s.y
    k = c.kind
    warp = c.noise(98,8,x=c.x+.84*c.wash)
    weft = c.noise(9,96,y=c.y+.78*c.chip)
    if k in ("tatami","yoimiFloorTatamiEdge"):
        ornate = k=="yoimiFloorTatamiEdge"
        mat = index(x*4)
        u,v = 4*x,2*y+.5*(mat%2)
        straw = .42*wave(48*y+.023*warp)+.41*weft+.28*wave(x*32)
        s.shade(.24*straw+.077*(mat%2))
        s.h += .12*straw
        hem = to_edge(u)*64
        s.mark(hem<(9 if ornate else 4),"242736" if ornate else "365240",.12)
        if ornate:
            s.mark((hem<8)&(hem>6),"ca8f52",.05)
            diamond = abs(hem+to_edge(16*y)*14-5)
            s.mark(diamond<1.26,"ebc47d",.04)
            s.mark(hem<1.3,"912320",.03)
        s.joint(np.minimum(hem,to_edge(v)*128),.2,1.55)
    elif k=="brocade":
        a,b = to_edge(4*x),to_edge(4*y)
        d = np.hypot(a-.19,b-.19)
        s.mark(a+b<.43,"51243c",.035)
        s.mark(d<.16,"d07339",.06)
        s.mark(d<.082,"652340",-.03)
        s.mark((abs(a+b-.5)<.033)|(abs(d-.144)<.026)|(a+b<.13),"f1be60",.13,.89)
        s.mark(a+b>.83,"e19444",.12,.83)
        s.shade(.13*weft+.08*warp)
    elif k=="bookSpines":
        c.x,c.y = c.y,c.x
        u,v,i,j,w = c.courses(4,23,.18,.46)
        colors = np.stack([rgb(code) for code in ("814033","455d4c","64404d","996234","473844","414853")])
        s.color = colors[c.rng.integers(0,len(colors),(23,4))[j,i]]
        band = (abs(to_edge(u)-.16)<.024)|(abs(to_edge(u)-.25)<.022)
        s.mark(band,"e8ae5b",.14,.77)
        s.mark((u>.34)&(u<.63)&(abs(v-.5)<.26),"512526",-.08)
        s.mark((u>.38)&(u<.59)&(abs(v-.5)<.16)&(c.fine>-.18),"e3b362",.08,.72)
        s.h += .22*wave(v*.5)
        s.shade(.16*wave(v*.5)+.11*c.chip)
        s.joint(np.minimum(to_edge(u)*w,to_edge(v)*11),.31,1.6,"211823")
    elif k=="ropeHemp":
        braid = 7*x+12*y+.06*c.wash
        strand = wave(braid)+.38*wave(3*braid+.43)
        s.shade(.18*strand+.13*warp)
        s.h += .21*strand
        s.joint(to_edge(braid)*17,.25,1.67,"664028")
    elif k in ("rattan","linen","canvas"):
        n = dict(rattan=20,linen=56,canvas=32)[k]
        a, b = x*n+.043*c.wash,y*n+.03*c.chip
        top = (index(a)+index(b))%2==0
        thread = np.where(top,to_edge(a),to_edge(b))
        weave = wave(.5*thread)-.5
        s.h += (.33 if k=="rattan" else .11)*weave
        s.shade(.29*weave+.093*np.where(top,warp,weft))
        if k=="rattan":
            s.mark(thread<.084,"68402d",-.13)
        if k=="canvas":
            seam = to_edge(x*4)*64
            s.mark(seam<4,"845636",.17)
            s.mark((seam<2)&(to_edge(y*32)<.27),"ffe0a4",.1)
    elif k=="leather":
        _,gap,tint = c.cells(33,31,.96)
        s.mark(sat(1-8*gap)*.48,"351d25",-.22,.04)
        s.shade(.14*tint)
        seam = to_edge(2*x)*128
        s.mark(seam<3,"40232a",-.28)
        s.mark((abs(seam-5)<1.5)&(to_edge(y*27+x*3)<.29),"d99765",.11)
    else:
        nap = c.noise(38,11,y=c.y+5*wave(x))
        s.shade(.079*nap+.18*c.fine+.078*warp)
        s.h += .052*nap+.036*c.fine
        s.mark(c.fine>.83,"6e966a",.07)


V4_FAMILIES = {
    outcrop: "strataRock lichenRock blackwellShale blackwellDampFoot",
    deposits: "sandRipple tidalWet snowSlush riverPebble",
    forest_floor: "sylvaneMossFoot",
    stonework: "retainAshlar copingStone stairNosing mossJoint wetLine aldenLoessWall aldenPlinth "
               "ashportTarGranite ashportBarnacle velkIceBrick mornhallCutRock "
               "yoimiIshigaki yoimiRedBrick",
    geology: "saltCrust sootStreak iceCrack plasterLime terrazzo kalmorBasaltCol "
             "kalmorSlagFoot mornhallOreVein mornhallFloorShale",
    shingles: "slateRoof clayRoofTile cedarShingle glazedTile aldenRoofOchre velkRoofSnow "
              "sylvaneRoofBark blackwellRoofSlate yoimiBlackTile",
    joinery: "rootBark timberFrame boardwalk lacquerRed parquet ashportFloorDeck velkRedLacquer "
             "sylvaneCarvedCedar sylvaneFloorRing",
    metalwork: "zincRoof verdigrisCopper castIron rivetSteel copperPipe ashportRoofZinc "
               "velkFloorGrate kalmorRoofIron kalmorFloorPlate mornhallRoofCage",
    panes: "washiPanel frostedGlass stainedAmber",
    mosaic: "ceramicTile aldenFloorSun blackwellFloorCheck",
    textile: "tatami felt leather brocade linen bookSpines canvas ropeHemp rattan yoimiFloorTatamiEdge",
}
V4_DRAW = {kind: fn for fn, names in V4_FAMILIES.items() for kind in names.split()}


def v4_pixels(c):
    """The same periodic fields feed pigment, bevel highlights, AO and specular response."""
    spec = V4[c.kind]
    s = Layer(c)
    V4_DRAW[c.kind](s)
    rough = blend(spec.high, spec.low, sat(s.polish))
    normal, orm = normal_baker.bake(s.h, rough, s.metal >= .5, strength=3.6*c.n/128)
    nx, ny = (normal[..., :2].astype(float)-127.5).transpose(2,0,1)
    shade = (ny-nx)/164 * (.78+.22*c.chip)
    pigment = s.color + shade[...,None]*[42,35,25] - (1-orm[...,0:1]/255)*[28,21,10]
    # Roll off pale stone, paper and snow together before palette reduction.
    # Keep RGB ratios and midtones intact instead of clipping each channel to white.
    luma = pigment @ [.2126,.7152,.0722]
    over = np.maximum(0,luma-202)
    pigment *= ((202+over/(1+over/36))/(202+over))[...,None]
    albedo = np.clip(np.rint(pigment),0,255).astype(np.uint8)
    if s.alpha is not None:
        albedo = np.dstack((albedo,np.rint(s.alpha).astype(np.uint8)))
    maps = dict(albedo=albedo,normal=normal,orm=orm)
    if s.glow is not None:
        maps["emissive"] = np.clip(np.rint(s.glow),0,255).astype(np.uint8)
    return maps


def v4_palette(albedo):
    """Quantize only the completed tile, so border samples never skew its colour weights."""
    image = Image.fromarray(albedo[..., :3])
    quantized = image.quantize(colors=24,method=Image.Quantize.MEDIANCUT,kmeans=2,
                               dither=Image.Dither.NONE).convert("RGB")
    if albedo.shape[2]==4:
        quantized.putalpha(Image.fromarray(albedo[..., 3]))
    return quantized


def _render(c, color, height, roughness, metallic):
    if not np.isfinite(color).all():
        raise ValueError(f"{c.kind}: 非有限颜色值")
    # 保持同一物理起伏比例。按逻辑格分辨率缩放斜率，避免切换簇大小时改变坡度。
    normal, orm = normal_baker.bake(height, roughness, metallic, strength=3.6*c.n/128)
    albedo = np.rint(np.clip(color, 0, 255)).astype(np.uint8)
    return dict(albedo=albedo, normal=normal, orm=orm)


def generate(kind, seed=0, size=256, cluster=2):
    """确定性生成一套贴图。簇宽取最接近目标宽度的整格分割数。"""
    if kind not in DRAW and kind not in V4_DRAW:
        raise ValueError(f"未知材质 {kind!r}，运行 --list 查看可用名称")
    if not (isinstance(size, int) and isinstance(cluster, int)
            and cluster >= 1 and size >= cluster*32):
        raise ValueError("size 和 cluster 为正整数，每边至少保留 32 个逻辑像素")
    c = Canvas(kind, seed, round(size/cluster))
    maps = v4_pixels(c) if kind in V4 else _render(c, *DRAW[kind](c))
    return {name: (v4_palette(pixels) if kind in V4 and name=="albedo" else Image.fromarray(pixels))
            .resize((size, size), Image.Resampling.NEAREST)
            for name, pixels in maps.items()}


def save_set(kind, out, **kwargs):
    """将单套贴图保存为 <kind>_<channel>.png，返回对应路径。"""
    maps = generate(kind, **kwargs)
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    paths = {name: out / f"{kind}_{name}.png" for name in maps}
    for name, image in maps.items():
        image.save(paths[name], format="PNG", compress_level=9)
    return paths


def _check_kind(kind):
    # 在四边额外绘制一圈独立的坐标，直接比较该区域与平铺副本。
    # 烘焙用的最远采样是 8 格；保留 10 格即可检验法线和 AO 的跨边邻点。
    n, pad = 128, 10
    c = Canvas(kind, 0, n, pad)
    raw = DRAW[kind](c)
    center = np.s_[pad:-pad, pad:-pad]
    for channel in raw:
        if np.ndim(channel) < 2:
            continue
        pads = [(pad, pad), (pad, pad)] + [(0, 0)]*(channel.ndim-2)
        tiled = np.pad(channel[center], pads, mode="wrap")
        np.testing.assert_allclose(channel, tiled, rtol=0, atol=1e-6, err_msg=f"{kind} 接边")
    reference = _render(c, *raw)
    maps = generate(kind)
    for name, image in maps.items():
        buf = BytesIO()
        image.save(buf, format="PNG")
        buf.seek(0)
        with Image.open(buf) as reread:
            mode = "RGBA" if kind in ("leaf", "grass", "glass", "ice", "stainedGlass") and name == "albedo" else "RGB"
            if reread.format != "PNG" or reread.size != (256, 256) or reread.mode != mode:
                raise AssertionError(f"{kind}/{name}: PNG 格式、通道或尺寸错误")
            expected = np.repeat(np.repeat(reference[name][center], 2, axis=0), 2, axis=1)
            np.testing.assert_array_equal(np.asarray(reread), expected, err_msg=f"{kind}/{name}")
    xyz = np.asarray(maps["normal"], dtype=float)/127.5-1
    if not ((xyz[..., 2] > 0).all() and np.max(abs(np.linalg.norm(xyz, axis=2)-1)) < .007):
        raise AssertionError(f"{kind}: 非单位法线")
    orm = np.asarray(maps["orm"])
    if np.ptp(orm[..., 1]) < 8 or not np.ptp(np.asarray(maps["albedo"])[..., :3], axis=(0, 1)).any():
        raise AssertionError(f"{kind}: 缺少材质变化")
    if kind in ("leaf", "grass"):
        coverage = np.asarray(maps["albedo"])[..., 3].mean()/255
        if not .18 < coverage < .87:
            raise AssertionError(f"{kind}: 透明覆盖率异常 {coverage:.2%}")
    if kind == "wetCobble" and not (orm[..., 1].min() < 28 and orm[..., 1].max() > 115):
        raise AssertionError("积水和干石高光未分离")
    if kind == "brick":
        h = raw[1][center]
        joint, face = h < .18, h > .48
        ao = reference["orm"][center][..., 0]
        if not (joint.any() and face.any() and ao[joint].mean()+35 < ao[face].mean()):
            raise AssertionError("砖缝缺少凹陷遮蔽")


def self_test():
    normal_baker.self_test()
    if set(DRAW) != set(KINDS) or len(BASE) != 46 or V4.keys()!=V4_DRAW.keys():
        raise AssertionError("材质注册缺失")
    for kind in KINDS:
        _check_kind(kind)
    for kind in V4:
        # A second seed independent of the production atlas; test the unpadded CLI path.
        pixels = v4_pixels(Canvas(kind, 0, 128, 12))
        for channel, image in generate(kind).items():
            raw = pixels[channel]
            tile = raw[12:-12,12:-12]
            np.testing.assert_array_equal(raw[9:-9,9:-9], np.pad(tile,((3,3),(3,3),(0,0)),mode="wrap"),
                                          err_msg=f"{kind}/{channel} 接边")
            expected = np.asarray(v4_palette(tile)) if channel=="albedo" else tile
            np.testing.assert_array_equal(np.asarray(image)[::2,::2],expected,err_msg=f"{kind}/{channel}")
    a, b = (generate("brick", seed=seed, cluster=1)["albedo"] for seed in (13, 14))
    if np.array_equal(a, b):
        raise AssertionError("随机种子未生效")
    print(f"OK: {len(BASE)} city + {len(EXTRA)} variants + {len(V4)} v4, "
          "256x256, wrap XY/corners, normals, AO/roughness, alpha")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("kinds", nargs="*", help="一个或多个材质名")
    p.add_argument("--list", action="store_true", help="列出全部材质")
    p.add_argument("--out", type=Path, help="PNG 输出目录")
    p.add_argument("--size", type=int, default=256)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--cluster", type=int, default=2)
    p.add_argument("--self-test", action="store_true", help="全库内存自检，不写入文件")
    args = p.parse_args()
    if args.self_test:
        self_test()
    elif args.list:
        print("cityMaterials:", *BASE)
        print("variants:", *EXTRA)
        print("v4:", *V4)
    elif args.out and args.kinds:
        for kind in args.kinds:
            paths = save_set(kind, args.out, size=args.size, seed=args.seed, cluster=args.cluster)
            print(*paths.values())
    else:
        p.error("指定材质名与 --out，或使用 --list / --self-test")


if __name__ == "__main__":
    main()

