"""Soul Paradise 原创像素材质库。仅依赖 NumPy、Pillow。

python -B tools/textures/pbr_synth.py --self-test
python -B tools/textures/pbr_synth.py wetCobble tile --out <目录> --cluster 2

generate(kind, seed=0, size=256, cluster=2) 返回 dict[str, PIL.Image]。
albedo 是 sRGB 原色，法线 normal 为 OpenGL +Y，orm 是线性 AO/粗糙度/金属度。
cluster 控制每笔占用的输出像素宽度，建议 1 或 2。先画在逻辑像素格上，
再烘焙并以最近邻输出，三张图的细节共用同一取样位置。无外部素材。
"""
import argparse
from io import BytesIO
from pathlib import Path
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
        self.base = rgb(BASE[kind] if kind in BASE else EXTRA[kind])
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


def _basalt_hex(c):
    """周期六棱玄武岩柱截面，12×14 格对应 4 m 下约 0.33 m 六边形。"""
    cols, rows = 12, 14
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
            cx = (col + .5*(rmod & 1) + .5 + jx*.06) * dx
            cy = (row + .5 + jy*.06) * dy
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


def _render(c, color, height, roughness, metallic):
    if not np.isfinite(color).all():
        raise ValueError(f"{c.kind}: 非有限颜色值")
    # 保持同一物理起伏比例。按逻辑格分辨率缩放斜率，避免切换簇大小时改变坡度。
    normal, orm = normal_baker.bake(height, roughness, metallic, strength=3.6*c.n/128)
    albedo = np.rint(np.clip(color, 0, 255)).astype(np.uint8)
    return dict(albedo=albedo, normal=normal, orm=orm)


def generate(kind, seed=0, size=256, cluster=2):
    """确定性生成一套贴图。簇宽取最接近目标宽度的整格分割数。"""
    if kind not in DRAW:
        raise ValueError(f"未知材质 {kind!r}，运行 --list 查看可用名称")
    if not (isinstance(size, int) and isinstance(cluster, int)
            and cluster >= 1 and size >= cluster*32):
        raise ValueError("size 和 cluster 为正整数，每边至少保留 32 个逻辑像素")
    c = Canvas(kind, seed, round(size/cluster))
    maps = _render(c, *DRAW[kind](c))
    return {name: Image.fromarray(pixels).resize((size, size), Image.Resampling.NEAREST)
            for name, pixels in maps.items()}


def save_set(kind, out, **kwargs):
    """将单套贴图保存为 <kind>_<albedo|normal|orm>.png，返回对应路径。"""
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
    if set(DRAW) != set(KINDS) or len(BASE) != 46:
        raise AssertionError("材质注册缺失")
    for kind in KINDS:
        _check_kind(kind)
    a, b = (generate("brick", seed=seed, cluster=1)["albedo"] for seed in (13, 14))
    if np.array_equal(a, b):
        raise AssertionError("随机种子未生效")
    print(f"OK: {len(BASE)} city + {len(EXTRA)} variants, {len(KINDS)*3} PNGs, "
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
    elif args.out and args.kinds:
        for kind in args.kinds:
            paths = save_set(kind, args.out, size=args.size, seed=args.seed, cluster=args.cluster)
            print(*paths.values())
    else:
        p.error("指定材质名与 --out，或使用 --list / --self-test")


if __name__ == "__main__":
    main()

