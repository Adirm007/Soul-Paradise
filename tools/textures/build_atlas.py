"""Soul Paradise · 生成完整场景 PBR 贴图库。依赖与 pbr_synth 相同。

python -B tools/textures/build_atlas.py                     生成并回读验收
python -B tools/textures/build_atlas.py --check             只验收磁盘文件
python -B tools/textures/build_atlas.py --overview out.png  只读贴图库，导出自检拼图
"""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
from typing import NamedTuple

import numpy as np
from PIL import Image, ImageDraw

if __package__:
    from . import normal_baker, pbr_synth as synth
else:
    import normal_baker
    import pbr_synth as synth


ASSETS = Path(__file__).resolve().parents[2] / "web/world/scene-assets"
OUT = ASSETS / "textures"
SIZE, CLUSTER = 256, 2
N = SIZE // CLUSTER
CHANNELS = dict(albedo="srgb", normal="linear", orm="linear:ao,roughness,metallic", emissive="srgb")
SHARED = dict(macro=("macro", 37), grime=("grime", 6), puddle=("puddle", 11),
              waterNormal=("water_normal", 6), waterFoam=("water_foam", 3))
TRANSPARENT = {"glass", "ice", "stainedGlass"} | synth.V4_ALPHA
# v3 actual bytes, including the original manifest and five shared maps.
BASELINE_BYTES = 6_219_904
BASELINE_DIGEST = "4727c7ff5749fc532e8da78c8e5a9b685c811ee1b8699531483745be2d798c64"
V4_ALLOWANCE = 250_000
BYTE_LIMIT = BASELINE_BYTES + len(synth.V4)*V4_ALLOWANCE
EMISSION = dict(light=5, paper=2.5, daylight=.6, crystal=.8, stainedGlass=1.8, cinder=.3)
COLORS = synth.BASE | synth.EXTRA
# 叶簇的覆盖、金属上的氧化斑分布均按实际平铺审查挑选；其余取每材质的首个变体。
SEEDS = dict(leaf=3, grass=4, iron=4, bronze=2, copper=2, copperPatina=3, rust=0)


class Surface(NamedTuple):
    meters: int
    colors: int
    normal: float
    low: float
    high: float
    metal: float
    porosity: float
    dye: float
    macro: float
    fallback: str = ""
    finish: str = ""


# §4.6。底色由 T0 给出，基础材质的天气分类沿用 city-kit-base。
# 定向图案不混入旋转副本，以免出现两组砖缝或破碎的窗棂。
SURFACES = {
    #                 m  色数  法线    粗糙度    金属 孔隙   染色 宏观混合
    "stone":          Surface(4, 16, 1.0, .72, .95, 0,   .7, .60, .25),
    "basalt":         Surface(4, 14, 1.1, .70, .90, 0,   .4, .60, .10),
    "brick":          Surface(4, 18, .9,  .80, .95, 0,   .8, .65, .02),
    "marble":         Surface(4, 12, .4,  .25, .45, 0,   .2, .48, 0),
    "tile":           Surface(4, 14, 1.2, .45, .70, 0,   .4, .65, 0),
    "wood":           Surface(4, 16, .7,  .60, .85, 0,   .6, .70, .03),
    "bark":           Surface(4, 12, 1.4, .85, 1.0, 0,   .9, .55, .10),
    "leaf":           Surface(4, 14, .8,  .70, .90, 0,   .5, .75, .14),
    "copper":         Surface(2, 12, .5,  .30, .50, .85, 0,  0,   .02),
    "iron":           Surface(2, 12, .5,  .45, .65, .80, .1, 0,   .18),
    "gold":           Surface(2, 12, .8,  .20, .35, .90, 0,  0,   0),
    "glass":          Surface(2, 8,  .2,  .05, .20, 0,   0,  0,   .09),
    "light":          Surface(2, 8,  .1,  .20, .30, 0,   0,  0,   0),
    "paper":          Surface(2, 10, .2,  .80, .90, 0,   .9, .30, .05),
    "velvet":         Surface(2, 10, .5,  .85, 1.0, 0,   .9, .90, .07),
    "water":          Surface(2, 8,  .3,  .05, .15, 0,   0,  0,   .15),
    "lacquer":        Surface(2, 10, .3,  .25, .40, 0,   .1, .70, .02),
    "daylight":       Surface(2, 8,  .1,  .35, .45, 0,   0,  0,   0),
    "crystal":        Surface(2, 10, 1.0, .10, .20, 0,   0,  0,   0),
    "snow":           Surface(4, 10, .6,  .70, .90, 0,   .3, .42, .35),
    "ice":            Surface(4, 10, .6,  .05, .20, 0,   0,  0,   .12),
    "frost":          Surface(4, 10, .5,  .50, .65, 0,   .3, .55, .23),
    "moss":           Surface(4, 12, .9,  .85, 1.0, 0,   .9, .68, .33),
    "mud":            Surface(4, 12, .8,  .80, 1.0, 0,   1,  .65, .35),
    "slate":          Surface(4, 12, 1.1, .55, .75, 0,   .4, .65, 0),
    "thatch":         Surface(4, 14, 1.3, .90, 1.0, 0,   1,  .65, .05),
    "plaster":        Surface(4, 12, .5,  .80, .95, 0,   .8, .70, .34),
    "soot":           Surface(4, 10, .6,  .85, 1.0, 0,   .7, .60, .35),
    "mortar":         Surface(4, 10, .6,  .85, .95, 0,   .8, .60, .30),
    "stainedGlass":   Surface(2, 16, .3,  .10, .20, 0,   0,  0,   0),
    "rust":           Surface(2, 12, .9,  .75, .90, .40, .3, 0,   .20),
    "brass":          Surface(2, 10, .4,  .25, .40, .85, 0,  0,   .12),
    "bronze":         Surface(2, 12, .7,  .40, .55, .75, 0,  0,   0),
    "sandstone":      Surface(4, 14, .9,  .80, .95, 0,   .8, .62, .08),
    "granite":        Surface(4, 14, .8,  .65, .85, 0,   .3, .62, .08),
    "cedarWood":      Surface(4, 14, .7,  .65, .85, 0,   .6, .70, .02),
    "bamboo":         Surface(2, 10, .6,  .45, .60, 0,   .3, .60, 0),
    "parchment":      Surface(2, 10, .2,  .80, .90, 0,   .9, .46, .08),
    "obsidian":       Surface(4, 10, .9,  .15, .30, 0,   0,  0,   .15),
    "cinder":         Surface(4, 12, 1.1, .85, 1.0, 0,   .6, .32, 0),
    "ash":            Surface(4, 10, .4,  .90, 1.0, 0,   1,  .62, .35),
    "darkWood":       Surface(4, 14, .6,  .45, .70, 0,   .5, .70, .02),
    "weatheredStone": Surface(4, 14, 1.1, .80, .95, 0,   .8, .60, .09),
    "copperPatina":   Surface(4, 12, .8,  .60, .75, .45, .2, 0,   .03),
    "snowRoof":       Surface(4, 10, .9,  .70, .85, 0,   .3, .45, .04),
    "wetCobble":      Surface(4, 16, 1.2, .25, .55, 0,   .3, .62, .14),

    "cobble":         Surface(4, 16, 1.2, .66, .91, 0,   .6, .65, .13, "wetCobble", "stone"),
    "terracotta":     Surface(4, 14, 1.2, .50, .74, 0,   .5, .60, 0,   "tile", "tile"),
    "herringbone":    Surface(4, 16, .7,  .45, .69, 0,   .5, .68, 0,   "wood", "wood"),
    "checkerMarble":  Surface(4, 16, .4,  .25, .45, 0,   .2, .34, 0,   "marble", "stone"),
    "wainscot":       Surface(4, 16, .6,  .40, .70, 0,   .5, .60, 0,   "darkWood", "wood"),
    "wallpaper":      Surface(4, 16, .3,  .45, .95, 0,   .7, .50, 0,   "plaster", "cloth"),
    "carpet":         Surface(2, 20, .5,  .76, .98, 0,   .9, .50, 0,   "velvet", "cloth"),
    "shoji":          Surface(2, 14, .3,  .58, .90, 0,   .8, .35, 0,   "paper", "glass"),
    "grass":          Surface(4, 14, .8,  .70, .90, 0,   .5, .72, 0,   "moss", "leaf"),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def city_finishes():
    source = (ASSETS / "city-kit-base.js").read_text(encoding="utf-8")
    entries = re.findall(r"""(\w+)\s*:\s*\[\s*0x([a-fA-F0-9]{6})\s*,\s*['"](\w+)['"]""", source)
    require({k: rgb.lower() for k, rgb, _ in entries} == synth.BASE and len(entries) == 46,
            "cityMaterials 底色或名称与 pbr_synth.BASE 不一致")
    require(SURFACES.keys() == COLORS.keys() and len(synth.EXTRA) == 9, "材质表缺项")
    return {k: finish for k, _, finish in entries}


def header():
    return dict(version=1, texelDensity=64, logicalDensity=32, glbUvMeters=8, size=SIZE,
                normal="opengl", channels=CHANNELS, shared={}, materials={}, extras={})


def descriptor(k, finishes):
    s = SURFACES[k]
    entry = dict(albedo=f"{k}/albedo.png", normal=f"{k}/normal.png", orm=f"{k}/orm.png",
                 emissive=f"{k}/emissive.png" if k in EMISSION else None,
                 baseColor="#" + COLORS[k], tileMeters=s.meters, normalScale=s.normal,
                 roughness=[s.low, s.high], metalness=s.metal, finish=s.finish or finishes[k],
                 porosity=s.porosity, dyeStrength=s.dye, macro=s.macro,
                 transparent=k in TRANSPARENT, opacity=1, emissiveIntensity=EMISSION.get(k, 0),
                 seed=SEEDS.get(k, 1), sha256={})
    if k in synth.EXTRA:
        require(s.fallback in finishes and s.finish, f"{k} 缺少回退或天气分类")
        entry["fallback"] = s.fallback
    if k == "grass":
        entry["alphaTest"] = .5
    return entry


def byte(x):
    return np.rint(np.clip(x, 0, 255)).astype(np.uint8)


def texture(pixels):
    return Image.fromarray(pixels).resize((SIZE, SIZE), Image.Resampling.NEAREST)


# 在周期外多画 12 圈，其中 8 圈留给法线和 AO 的卷积核。
PAD = 12
CENTER = np.s_[PAD:-PAD, PAD:-PAD]


def wrapped(a, label):
    """跨界继续绘制的四条边及角点应等于相邻副本，不复制最末一行来掩盖缝。"""
    tile = a[CENTER]
    border = [(3, 3), (3, 3)] + [(0, 0)] * (a.ndim - 2)
    actual = a[PAD-3:-PAD+3, PAD-3:-PAD+3]
    require(np.array_equal(actual, np.pad(tile, border, mode="wrap")), f"{label} 有接缝")
    return tile


def shared_maps():
    c = synth.Canvas("water", 4462, N, PAD)
    # 广域明度以中灰为中心。墙脚的溅点与细长雨痕共用沉积底层。
    macro = .50 + .36*c.noise(3) + .21*c.noise(7) + .10*c.noise(13) + .045*c.chip
    drip = c.noise(52, 7, x=c.x + 2*c.wash)
    grime = .35 + .38*c.noise(13, 8) + .24*drip + .34*c.chip + .15*c.fine
    # 0.55–1 为天气动态阈值。压低平台中值，保留少量深洼。
    warped_y = c.y + 6*c.noise(6) + 2*c.chip
    puddle = .30 + .47*c.noise(7, 11, y=warped_y) + .21*c.noise(17, 23) + .09*c.fine

    # 双向短浪叠加。长波脊在侧风中断开，碎泡沿被扰动的胞间边界聚集。
    x = c.x + 4*c.noise(8, 12)
    y = c.y + 8*c.noise(6, 5) + 2*c.chip
    wind = c.noise(9, 29, x=x, y=y) + .52*c.noise(21, 48, y=y)
    chop = c.noise(26, 16, x=x) + .38*c.noise(42, 61, y=y)
    wave = .55*wind + .29*chop + .16*abs(wind) + .05*c.fine
    normals, _ = normal_baker.bake(wave, strength=1.65)
    _, edge, _ = c.cells(12, 16, .93)
    lacing = synth.sat(1 - 10*edge)
    foam = .16 + .51*lacing + .28*c.noise(15, 22, y=y) + .18*c.fine + .14*c.wash

    result = {"waterNormal": texture(wrapped(normals, "water_normal"))}
    for key, field in dict(macro=macro, grime=grime, puddle=puddle, waterFoam=foam).items():
        # 灰度内容存 RGB，保持所有非透明图的解码通道一致。
        levels = np.rint(synth.sat(field)*63)
        gray = wrapped(byte(levels*255/63), key)
        result[key] = texture(gray).convert("RGB")
    return result


def ornament(c):
    """铜皮折边和铆钉、鎏金卷草及余烬裂口。返回附加高度、裂隙发光面积。"""
    k = c.kind
    if k in ("copper", "copperPatina"):
        x = synth.to_edge(c.x/64)*64
        seam = .13*(x < 4) - .26*(x < 2)
        if k == "copper":
            y = synth.to_edge(c.y/128)*128
            stud = np.hypot(x-7, synth.to_edge((c.y+16)/32)*32)
            seam += .16*(stud < 3) - .06*((stud >= 3) & (stud < 4)) - .16*(y < 2)
        return seam, None
    if k in ("gold", "bronze"):
        # 旋转对称的双叶花卷，茎在菱形角相连。
        x, y = np.abs(c.x % 64 - 32), np.abs(c.y % 64 - 32)
        bud = np.hypot(x, y)
        vine = abs(np.hypot(x-10, y-10)-9) < 1.6
        leaf = ((x-20)/8)**2 + (y/3.6)**2 < 1
        relief = .13*vine + .11*leaf + .16*(bud < 5) + .09*(abs(x+y-32) < 1.5)
        return relief, None
    if k == "cinder":
        _, edge, _ = c.cells(9, 12, .92)
        split = synth.sat(1-21*edge)*synth.sat(.50 + 1.8*c.wash + .38*c.chip)
        return -.23*split, split
    return None, None


def decorate(c, rgb, normal, orm):
    """在 T0 的像素簇上处理材质局部特征，修改高度时也更新切线法线与遮蔽。"""
    k = c.kind
    relief, split = ornament(c)
    if relief is not None:
        n, mask = normal_baker.bake(relief, strength=3.6)
        v, w = normal/127.5 - 1, n/127.5 - 1
        combined = v/v[..., 2:] + w/w[..., 2:] - [0, 0, 1]
        normal = byte(127.5*(1 + combined/np.linalg.norm(combined, axis=2, keepdims=True)))
        orm[..., 0] = byte(orm[..., 0] * (mask[..., 0]/255))
        rgb *= 1 + 1.35*relief[..., None]
    if k == "stainedGlass":
        # 六色玻璃片。交点处保留 T0 铅线，与透明度和法线完全对齐。
        i, j = synth.index((c.x+c.y)/32), synth.index((c.y-c.x)/32)
        tile = (i + 2*j) % 4
        tile = np.where((i+j) % 4 == 0, 4 + (i % 2), tile)
        panes = [[213, 95, 133], [243, 176, 100], [85, 153, 179],
                 [140, 105, 182], [216, 153, 189], [180, 68, 100]]
        glass = np.asarray(panes)[tile] * (1 + c.grit + .13*c.wash)[..., None]
        rgb = np.where((orm[..., 2:] > 0), rgb, glass)
    elif k == "sandstone":
        rgb *= 1 + .115*c.noise(6, 63, y=c.y+3*c.wash)[..., None]
    elif k == "granite":
        rgb += ((c.fine > .72)*38. - (c.fine < -.70)*29.)[..., None]
    elif k == "copperPatina":
        streak = c.noise(60, 6)
        rgb = synth.paint(rgb, "53978a", .63 + .21*streak + .11*c.wash)
    elif synth.DRAW[k] == synth.metal and k != "gold":
        # 压低孤立的大块锈斑，在氧化层边沿保留碎亮的裸金属。
        oxide = 1 - orm[..., 2]/255
        wash = (.15 if k == "copper" else .32) + .21*c.chip + .13*c.fine
        rgb = synth.paint(rgb, c.base*.85, wash*oxide)
        if k == "rust":
            rgb = synth.paint(rgb, "a25431", .33*(1-oxide))
    elif k in ("mud", "mortar"):
        # 砾石埋进粗砂。顺车辙的积泥只在个别低处出现。
        sand = c.noise(77) + .48*c.chip
        rgb += (sand[..., None] * [13, 11, 9] + (sand > .86)[..., None]*[22, 19, 14])
        if k == "mud":
            rut = c.noise(4, 42, y=c.y+6*c.wash+1.3*c.chip)
            rgb = synth.paint(rgb, "32272a", synth.sat(rut-.34)*.72)
            orm[..., 1] = byte(orm[..., 1] - 54*synth.sat(rut-.34))
    elif k in ("glass", "daylight", "water"):
        # 冷暖透光斑。窗玻璃微带纵纹，水面只在波峰上点亮。
        if k == "water":
            rgb += synth.sat((normal[..., 1].astype(float)-134)/24)[..., None]*[26, 16, 11]
        else:
            rgb += (c.noise(33, 6) + .5*c.wash)[..., None]*[11, 5, -3]
    elif k in ("velvet", "carpet", "shoji"):
        fibre = c.noise(92, 12) + .65*c.noise(15, 103)
        rgb += fibre[..., None]*[5, 6, 9]
    elif k == "light":
        core = np.hypot(c.x-128, c.y-128)/128
        rgb += synth.sat(.7-core)[..., None]*[8, 28, 72]
    elif k in ("wood", "darkWood", "cedarWood", "herringbone"):
        # 顺纹纤维和节疤暗边，避免长条木板只剩等距黑线。
        grain = c.noise(6, 98, y=c.y+2*c.wash) if k != "herringbone" else c.chip
        rgb += grain[..., None]*[18, 13, 7]
    elif k == "leaf":
        rgb += c.wash[..., None]*[14, 15, -7]
    elif k in ("wetCobble", "cobble"):
        # 暖色磨光石顶，低洼水膜偏靛青，石块边缘只留零星的冷亮反光。
        gloss = synth.sat((110. - orm[..., 1])/95.)
        edge = (normal[..., 1] > 176) & (normal[..., 0] < 121)
        rgb += (gloss[..., None]*[-4, 2, 10] + edge[..., None]*[15, 16, 19]
                + c.noise(18, 21)[..., None]*[12, 6, -5])
    elif k == "cinder":
        rgb = synth.paint(rgb, "ff4919", split)

    if synth.DRAW[k] in (synth.masonry, synth.roof, synth.timber, synth.metal, synth.stems, synth.mineral):
        # 在左上倒角落一笔碎亮色。暖石材保留偏蓝紫的缝隙，不把高光铺满平面。
        nx, ny = (normal[..., :2].astype(float)-127.5).transpose(2, 0, 1)
        glint = (ny-nx)/150 * (.80+.35*c.chip)
        rgb += glint[..., None]*[42, 33, 21]
        rgb += (1 - orm[..., :1]/255)*[-9, -4, 12]
    return rgb, normal, orm


def palette(k, pixels, alpha):
    """色域对齐旧城市染色基准。校正均色时保留灰缝、腐蚀斑和深色轮廓。"""
    base = synth.rgb(COLORS[k])
    if k == "leaf":
        # 背景用暗靛绿的林下阴影，量化后再从色板精确取最暗色。
        shade = base*[.54, .61, .72]
        pixels = np.where(alpha[..., None] == 0, shade, np.maximum(pixels, shade+3))
    if k in synth.BASE:
        weight = np.clip(pixels.mean(axis=2, keepdims=True)/base.mean(), .22, 1)
        if k == "stainedGlass":
            weight = (alpha[..., None] < 255).astype(float)
        # 让浅色高光仍有余量，避免雪瓦和白石在冷光下发白成片。
        if k == "snowRoof":
            pixels = .64*pixels + .36*base
            weight = np.ones_like(weight)
        mute = min(.09, 6.5 / np.ptp(base))
        target = .95*base + mute*((base @ [.2126, .7152, .0722])-base)
        for _ in range(4):
            delta = target - pixels.mean(axis=(0, 1))
            pixels = np.clip(pixels + weight*delta/weight.mean(), 0, 255)
    image = Image.fromarray(byte(pixels))
    indexed = image.quantize(colors=SURFACES[k].colors, method=Image.Quantize.MEDIANCUT,
                             kmeans=2, dither=Image.Dither.NONE)
    if len(indexed.getcolors()) < SURFACES[k].colors:
        # 中位切分碰到重复中心时，用最远色初始化，保留小面积的亮点和铅线。
        indexed = image.quantize(colors=SURFACES[k].colors, method=Image.Quantize.MAXCOVERAGE,
                                 kmeans=2, dither=Image.Dither.NONE)
    result = np.array(indexed.convert("RGB"))
    if k == "leaf":
        dark = np.argmin(result @ [.2126, .7152, .0722])
        result[alpha == 0] = result.reshape(-1, 3)[dark]
    return result


def emission(k, rgb, alpha):
    if k == "cinder":
        # 从最终红色裂隙提取热芯，周围黑石不发光。
        hot = np.maximum(rgb[..., 0].astype(float) - 1.7*rgb[..., 1], 0)
        return byte(synth.sat(hot[..., None]/100)*[255, 77, 18])
    if k == "stainedGlass":
        return np.where(alpha[..., None] == 255, 0, rgb)
    if k == "paper":
        return byte(rgb*[1, .77, .48])
    return rgb


def material_maps(k, seed):
    maps = synth.generate(k, seed, size=SIZE, cluster=CLUSTER)
    c = synth.Canvas(k, seed, N, PAD)
    # 独立绘制边界外相邻笔触，同时校对 T0 的打包和取样方向。
    source = synth.DRAW[k](c)
    normal, orm = normal_baker.bake(*source[1:], strength=3.6)
    color = byte(source[0])
    for channel, array in dict(albedo=color, normal=normal, orm=orm).items():
        reference = texture(wrapped(array, f"{k}/{channel}"))
        require(reference.tobytes() == maps[channel].tobytes(), f"{k}/{channel} 与跨边取样不符")
        array[CENTER] = np.asarray(maps[channel])[::CLUSTER, ::CLUSTER]

    pigment, normal, orm = decorate(c, color[..., :3].astype(float), normal, orm)
    rgb = wrapped(byte(pigment), k).astype(float)
    alpha = color[CENTER][..., 3] if color.shape[-1] == 4 else None
    rgb = palette(k, rgb, alpha)
    albedo = np.dstack((rgb, alpha)) if k in TRANSPARENT or k == "grass" else rgb

    s = SURFACES[k]
    orm = wrapped(orm, k)
    ao, rough, metal = orm.transpose(2, 0, 1)
    # 保留相对粗糙度和凹槽遮蔽，实际范围与清单一致。金属系数由材质统一乘入。
    lo, hi = np.percentile(rough, [1, 99])
    r = synth.sat((rough.astype(float)-lo)/max(hi-lo, 1))
    packed = np.stack((byte(255 - .62*(255-ao)), byte(255*(s.low+(s.high-s.low)*r)),
                       byte((metal >= 128)*255)), axis=2)
    result = dict(albedo=texture(albedo), normal=texture(wrapped(normal, k)), orm=texture(packed))
    if k in EMISSION:
        result["emissive"] = texture(emission(k, rgb, alpha))
    return result


def lab(rgb):
    """sRGB 均色 → CIELAB D65，按 §4.5 与染色基准比较。"""
    v = rgb/255
    linear = np.where(v <= .04045, v/12.92, ((v+.055)/1.055)**2.4)
    xyz = np.array([[.4124564, .3575761, .1804375],
                    [.2126729, .7151522, .0721750],
                    [.0193339, .1191920, .9503041]]) @ linear / [.95047, 1, 1.08883]
    x, y, z = np.where(xyz > (6/29)**3, np.cbrt(xyz), xyz*(29/6)**2/3 + 4/29)
    return np.array([116*y-16, 500*(x-y), 200*(y-z)])


# 标尺测量的是成品上的平均节距。无缝纹理的离散频率为每张图上的完整单元数。
# 以 AO 的深槽定位砌体和木板，靠法线定位曲面方向与湿石脊线。
RULER = {
    "brick": (.33, .11), "stone": ((.4, .65), .33),
    **dict.fromkeys(("sandstone", "weatheredStone", "granite"), ((.5, .8), .4)),
    **dict.fromkeys(("wetCobble", "cobble"), ((.16, .26), (.16, .26))),
    "basalt": (.35, .35), "bamboo": (.08, .3),
    **dict.fromkeys(("wood", "cedarWood", "darkWood", "herringbone"), (None, .20)),
    **dict.fromkeys(("tile", "slate", "snowRoof", "terracotta"), (None, .25)),
    **dict.fromkeys(("marble", "checkerMarble"), (.50, .50)),
}


def measure(k, maps):
    normal = np.asarray(maps["normal"])[::CLUSTER, ::CLUSTER, :2].astype(float)
    ao = np.asarray(maps["orm"])[::CLUSTER, ::CLUSTER, 0].astype(float)
    meters = SURFACES[k].meters
    if k in RULER:
        for a, target in enumerate(RULER[k]):
            if target is None:
                continue
            curved = k in ("wetCobble", "cobble", "basalt", "slate", "snowRoof", "terracotta", "tile")
            signal = normal[..., a] if curved else ao
            power = np.mean(abs(np.fft.rfft(signal, axis=1-a))**2, axis=a)
            count = 1 + np.argmax(power[1:])
            # 人字拼沿板法向（45°）量宽，六角石按相邻排距校正。
            pitch = meters/count
            if k == "herringbone":
                pitch /= np.sqrt(2)
            if k == "basalt" and a == 1:
                pitch /= np.sqrt(.75)
            yield "xy"[a], pitch, target
    elif k in ("mud", "ash", "moss", "snow", "soot", "mortar", "cinder", "plaster", "frost"):
        # 无规则团块取坡度纹理的能量加权空间频率，滤除直流。
        spectrum = np.sum(abs(np.fft.fft2(normal-normal.mean((0, 1)), axes=(0, 1)))**2, axis=2)
        radius = np.hypot(*np.meshgrid(np.fft.fftfreq(N)*N, np.fft.fftfreq(N)*N))
        yield "cluster", meters / np.average(radius, weights=spectrum), (.1, .5)


def check_material(k, maps):
    albedo = np.asarray(maps["albedo"])
    rgb = albedo[..., :3]
    s = SURFACES[k]
    colors = maps["albedo"].convert("RGB").getcolors(s.colors)
    require(colors and len(colors) == s.colors, f"{k} 未匹配 {s.colors} 色调色板")
    error = 0.
    if k in synth.BASE:
        error = np.linalg.norm(lab(rgb.mean(axis=(0, 1)))-lab(synth.rgb(COLORS[k])))
        require(error <= 8, f"{k} 染色均值偏差 ΔE={error:.2f}")
    if k in TRANSPARENT:
        require(np.ptp(albedo[..., 3]) > 0, f"{k} 缺少透明度变化")
    if k == "grass":
        alpha = albedo[..., 3]
        require(set(np.unique(alpha)) == {0, 255} and .18 < alpha.mean()/255 < .87, "草簇剪影异常")
    if k in EMISSION:
        require(np.ptp(np.asarray(maps["emissive"])) > 0, f"{k} 缺少发光明暗")
    orm = np.asarray(maps["orm"])
    rough = orm[..., 1]
    require(rough.min() == round(s.low*255) and rough.max() == round(s.high*255),
            f"{k} 粗糙度不在规定区间")
    require(set(np.unique(orm[..., 2])) <= {0, 255} and (not s.metal or orm[..., 2].any()),
            f"{k} 金属遮罩异常")
    pitches = []
    for axis, pitch, target in measure(k, maps):
        lo, hi = target if isinstance(target, tuple) else (target, target)
        deviation = abs(pitch/np.clip(pitch, lo, hi)-1)
        require(deviation <= .20, f"{k}.{axis} 实测 {pitch:.3f} m 超出 {target} ±20%")
        pitches.append((float(deviation), f"{k}.{axis}", float(pitch)))
    return error, pitches


def validate_image(name, image):
    require(image.size == (SIZE, SIZE), f"{name} 尺寸错误")
    kind, channel = name.split("/")
    alpha = channel == "albedo.png" and (kind in TRANSPARENT or kind == "grass")
    require(image.mode == ("RGBA" if alpha else "RGB"), f"{name} 通道错误")
    pixels = np.asarray(image)
    tile = pixels[::CLUSTER, ::CLUSTER]
    require(np.array_equal(pixels, np.repeat(np.repeat(tile, CLUSTER, axis=0), CLUSTER, axis=1)),
            f"{name} 像素簇错误")
    if channel in ("normal.png", "water_normal.png"):
        xyz = tile / 127.5 - 1
        require((xyz[..., 2] > 0).all() and np.max(abs(np.linalg.norm(xyz, axis=2)-1)) < .007,
                f"{name} 非单位法线")
    elif kind == "_shared":
        require((tile[..., 0:1] == tile).all() and np.ptp(tile) > 128, f"{name} 遮罩失效")


def png_bytes(name, image):
    validate_image(name, image)
    stream = BytesIO()
    image.save(stream, format="PNG", optimize=True)
    data = stream.getvalue()
    require(len(data) <= 120_000, f"{name} 超过 120 KB")
    return data


# Additional opaque terrain surfaces. V follows the street, X spans 4 metres.
REGIONS = {
    "mudShingle": ("mud", "795c49", "aea190"),
    "snowSpring": ("snow", "d7e4ea", "807267"),
    "slagSeam": ("cinder", "494043", "ff802f"),
    "rootLoam": ("moss", "566441", "92633d"),
    "glacier": ("ice", "79abc3", "e0f8fa"),
    "ochreCliff": ("sandstone", "a65636", "e5a668"),
    "fenMud": ("mud", "554e3c", "7a903e"),
    "tidalSand": ("sandstone", "ab916c", "e5d5a6"),
    "lavaGlass": ("obsidian", "383441", "82728b"),
    "pilgrimSlab": ("weatheredStone", "898275", "b9b993"),
    "reedRoof": ("thatch", "b58648", "ffe5a1"),
    "kilnTile": ("tile", "944335", "d5895b"),
    "splitLog": ("bark", "66412d", "cb8746"),
    "driftSnow": ("snow", "c8dbe7", "fffeff"),
    "laneAlden": ("stone", "b89b73", "ead39d"),
    "laneAshport": ("wetCobble", "627980", "b69267"),
    "laneVelk": ("granite", "8998ab", "cfdee7"),
    "laneKalmor": ("basalt", "564a49", "b67441"),
    "laneSylvane": ("wood", "88603c", "bc9960"),
    "laneBlackwell": ("slate", "605c69", "bcad91"),
    "laneMornhall": ("granite", "76665d", "cca457"),
    "laneYoimi": ("stone", "736d70", "ad6a52"),
}


def regional_maps(k, seed):
    """Height, wetness and tint share the same seams, chips and ruts."""
    fallback, dark, light = REGIONS[k]
    c = synth.Canvas(fallback, seed, N, PAD)
    x, y = c.x / 256, c.y / 256
    wave = lambda a: np.sin(2*np.pi*a)
    sat, edge = synth.sat, synth.to_edge
    macro = c.noise(3) + .42*c.wash
    grain = c.grit + .09*macro
    nx,ny = {"glacier":(4,10),"ochreCliff":(4,3),"lavaGlass":(6,5)}.get(k,(7,8))
    r, seam, stain = c.cells(nx,ny,.95)
    wet = sat(.35 - macro + .24*c.chip)
    h = grain + .22*macro
    exposure = grain.copy()
    hot = None
    if k.startswith("lane") or k == "pilgrimSlab":
        # Vary the bond, joint width, gutters and inlay, not just the palette.
        cols, rows = dict(laneAlden=(6,10), laneAshport=(11,13), laneVelk=(5,8),
                          laneKalmor=(8,8), laneSylvane=(2,18), laneBlackwell=(4,9),
                          laneMornhall=(8,7), laneYoimi=(4,13), pilgrimSlab=(4,5))[k]
        if k == "laneMornhall":
            c.y = c.y + 15*wave(x)
        u,v,i,j,w = c.courses(cols,rows,.13,1.9)
        d = np.minimum(edge(u)*w, edge(v)*256/rows)
        tint = c.rng.uniform(-1,1,(rows,cols))[j,i]
        if k == "laneAshport":
            radius,d,tint = c.cells(cols,rows,.72)
            d = np.minimum(d,.56-radius)*22
        if k == "laneSylvane":
            exposure += .14*c.noise(6,98)
        if k == "laneBlackwell":
            d = np.minimum(d,abs(edge(u)+edge(v)*.55-.092)*52)
        curb = edge(x)<.085
        curbJoint = np.minimum(abs(edge(x)-.085)*256,edge(y*6)*42)
        d = np.where(curb,curbJoint,np.minimum(d,curbJoint+edge(x)*16-1.35))
        track = abs(edge(x)-.288+.006*c.noise(2,5))
        rut = sat(1-track*39)*sat(.78+.45*c.wash)
        bevel = sat((d-.75+.78*c.chip-.95*c.wear)/2.7)
        band = (abs(edge(x)-.116)<.009) & (c.fine<.69)
        if k == "laneKalmor":
            band |= (track<.012) | ((track<.045)&(edge(y*14)<.07))
        if k == "laneYoimi":
            band |= (edge(x)<.17)&(j%2==0)
        if k == "laneVelk":
            band |= (macro>.4)&(c.chip>-.24)
        mix = sat(.45*curb + .93*band + .14*tint)
        h += .47*bevel+.16*curb-.19*rut
        wet = sat(.56*wet+.34*rut+.31*(1-bevel))
        exposure += .115*tint-.36*(1-bevel)+.14*((bevel>.67)&(bevel<1))-.16*rut
    elif k in ("mudShingle","fenMud","tidalSand"):
        radius, gap, tint = c.cells(27,24,.87)
        patch = sat(.4+1.4*macro+.55*c.chip)
        rubble = sat((.42-radius+.12*tint)*9)*patch
        mix = rubble if k=="mudShingle" else patch
        if k=="tidalSand":
            mix = .55*rubble+.32*sat(1.5*wave(13*y+.32*c.wash+wave(x)))
        h += (.35 if k=="mudShingle" else .12)*rubble+.16*mix
        wet = 1-.86*patch
        exposure += .18*tint*rubble-.26*wet-.12*((gap<.04)&(patch>.5))
    elif k in ("snowSpring","driftSnow"):
        drift = wave(4*y+.24*c.wash+wave(x))+.4*c.chip
        mix = sat(.42+1.55*macro+.18*drift)
        wet = mix if k=="snowSpring" else .05
        h += .19*drift-.44*wet
        exposure = grain*.52-.18*wet+.08*drift
    elif k in ("slagSeam","lavaGlass","glacier"):
        if k == "glacier":
            seam += .082*c.wash + .045*c.chip
            exposure += .09*c.noise(18,4)
        if k == "lavaGlass":
            seam += .12*c.wash + .065*c.chip
            exposure += .23*wave(4*x+6*y+.16*c.wash)
        seam = abs(seam)
        crack = sat(1-20*seam+.25*c.chip)
        mix = sat(.09/(seam+.08)-.43+crack)
        if k=="slagSeam":
            hot = sat(mix*(.24+macro+.44*c.fine)+.52*crack)
            mix = hot
        exposure += .18*stain-.14*crack
        h += .12*stain-.32*crack
        wet = .84-.6*crack
    elif k=="rootLoam":
        # Curved main roots split into tapering lateral roots along the loam.
        trunk = x+.069*wave(y)+.018*c.wash+.006*c.chip
        root = np.zeros_like(x)
        for i in range(3):
            u = trunk-i/3+.028*wave(2*y+i/3)
            root = np.maximum(root,sat(1-edge(u)/(.025+.012*wave(y+i/3))))
            for j in (-1,1):
                t = (y*3+i*.32+.38*j)%1
                branch = u+j*(.16*t+.019*wave(t))
                root = np.maximum(root,sat(1-edge(branch)/(.015*(1-t)+.001))*sat(6*t))
        mix = sat(root*2)
        h += .61*root
        exposure += .33*root-.23*((root>0)&(root<.35))+.12*c.chip
    elif k=="ochreCliff":
        layer = y*8+.24*wave(x*2)+.19*c.wash+.06*c.fine
        mix = .46*sat(wave(layer)+.2)+.28*sat(c.chip)
        h += .32*mix-.29*(edge(layer)<.075)
        exposure -= .26*(seam<.028)+.24*(edge(layer)<.075)
    elif k=="kilnTile":
        u,v,*_ = c.courses(11,8,.02,.5)
        mix = .44*sat(wave(u+.16))+.27*v
        h += .42*mix+.39*v
        exposure -= .32*(edge(v)<.08)+.19*(edge(u)<.06)
    else:
        straw = k=="reedRoof"
        grainLine = c.noise(74 if straw else 44,6,x=c.x+3*c.wash)
        mix = sat(.22+.37*grainLine+.18*c.wash)
        if straw:
            lap = (y*5+.14*c.chip)%1
            h += .4*lap
            exposure += .27*(lap-.5)
        else:
            cleft = sat(1-edge(x*6+.21*c.wash)*14)
            h -= .3*cleft
            exposure -= .33*cleft
        h += .32*mix
    pigment = np.array(list(bytes.fromhex(dark))) + mix[...,None]*(
        np.array(list(bytes.fromhex(light))) - np.array(list(bytes.fromhex(dark))))
    rgb = byte(np.round(pigment*(1+exposure[...,None])/4)*4)
    normal,orm = normal_baker.bake(h,np.clip(.87-.51*wet+.09*c.fine,.2,.96),0,3.1)
    maps = dict(albedo=rgb,normal=normal,orm=orm)
    if hot is not None:
        maps["emissive"] = byte(hot[...,None]**2*[255,93,16])
    return {channel:texture(wrapped(data,k+"/"+channel)) for channel,data in maps.items()}


def append_regions(manifest, files):
    for k,(fallback,color,_) in REGIONS.items():
        seed = synth.crc32(k.encode())
        base = manifest["materials"][fallback]
        entry = dict(base, fallback=fallback, baseColor="#"+color, tileMeters=4,
                     normalScale=.85, roughness=[.2,.96], metalness=0, transparent=False,
                     opacity=1, emissive=None, emissiveIntensity=.64 if k=="slagSeam" else 0,
                     seed=seed, sha256={})
        for channel,image in regional_maps(k,seed).items():
            name = f"{k}/{channel}.png"
            entry[channel] = name
            files[name] = png_bytes(name,image)
            entry["sha256"][channel] = hashlib.sha256(files[name]).hexdigest()
        manifest["extras"][k] = entry


def check_baseline(manifest):
    # Canonical v3 descriptors include every PNG digest, independent of JSON whitespace.
    digest = hashlib.sha256(json.dumps(manifest, sort_keys=True).encode()).hexdigest()
    require(digest == BASELINE_DIGEST, "旧 77 组材质清单或 PNG 哈希变化")
    regions = {"ochreCliff", "rootLoam", "driftSnow", "tidalSand", "fenMud",
               "lavaGlass", "glacier", "pilgrimSlab"}
    require(regions <= manifest["extras"].keys(), "区域材质缺项")


def v4_maps(k, seed):
    # Sample a larger domain before quantization, including the AO kernel across each edge.
    pixels = synth.v4_pixels(synth.Canvas(k, seed, N, PAD))
    tile = {ch: wrapped(a, f"{k}/{ch}") for ch, a in pixels.items()}
    images = {ch: texture(a) for ch, a in tile.items() if ch!="albedo"}
    albedo = synth.v4_palette(tile["albedo"])
    images["albedo"] = albedo.resize((SIZE,SIZE),Image.Resampling.NEAREST)
    colors = albedo.convert("RGB").getcolors(24)
    require(colors and len(colors)>=12 and np.std(np.asarray(albedo)[...,:3].mean(2))>6,
            f"{k} 色板或明度层次不足")
    spec = synth.V4[k]
    require(("emissive" in tile)==bool(spec.glow), f"{k} 自发光通道错误")
    if spec.glow:
        glow = tile["emissive"]
        require(glow.max()>60 and (glow==0).all(axis=2).any(), f"{k} 自发光缺少明暗分离")
        coverage = glow.any(axis=2).mean()
        if k=="kalmorSlagFoot":
            require(coverage<.08, f"{k} 余烬覆盖率过高 {coverage:.2%}")
        print(f"{k}: emissive {coverage:.2%}, peak RGB {tuple(map(int,glow.max((0,1))))}, "
              f"manifest intensity {spec.glow:g}")
    if k in synth.V4_ALPHA:
        require(np.ptp(tile["albedo"][...,3])>20, f"{k} 玻璃透明度失效")
    ao, rough, metal = tile["orm"].transpose(2,0,1)
    require(np.ptp(ao)>8 and np.ptp(tile["normal"][...,:2])>8, f"{k} 高度场失效")
    require(np.ptp(rough)>8 and rough.min()>=round(spec.low*255) and rough.max()<=round(spec.high*255),
            f"{k} 粗糙度异常")
    require(set(np.unique(metal))<={0,255} and bool(metal.any())==bool(spec.metal),
            f"{k} 金属遮罩异常")
    return images


def append_v4(manifest, files):
    check_baseline(manifest)
    old = manifest["materials"] | manifest["extras"]
    require(len(old)==77 and len(synth.V4)==75 and not old.keys() & synth.V4.keys()
            and synth.V4.keys()==synth.V4_DRAW.keys(), "v4 材质名称冲突或缺项")
    spec_path = ASSETS.parents[2]/"docs/v4-map-overhaul/design-spec/data/assets.v4.json"
    if spec_path.exists():
        materials = json.loads(spec_path.read_bytes())["materials"]
        require({k: v.fallback for k,v in synth.V4.items()} ==
                {k: v["fallback"] for k,v in materials.items()}, "v4 材质与设计清单不符")
    seen = {entry["sha256"]["albedo"] for entry in old.values()}
    peak_luma = {}
    for k, spec in synth.V4.items():
        seed = synth.crc32(k.encode())
        maps = v4_maps(k,seed)
        base = old[spec.fallback]
        # The average of the actual palette is the tint neutral, including mortar and inlays.
        rgb = np.asarray(maps["albedo"])[::CLUSTER,::CLUSTER,:3]
        peak_luma[k] = (rgb @ [.2126,.7152,.0722]).max()
        average = rgb.mean((0,1))
        base_color = byte(average)
        require(np.linalg.norm(lab(average)-lab(base_color))<1, f"{k} 染色基准偏差过大")
        finish = spec.finish or base["finish"]
        entry = dict(fallback=spec.fallback, baseColor="#"+base_color.tobytes().hex(),
                     tileMeters=4, normalScale=spec.scale, roughness=[spec.low,spec.high],
                     metalness=spec.metal, finish=finish, porosity=base["porosity"],
                     dyeStrength=min(.44, base["dyeStrength"]), macro=0,
                     transparent=k in synth.V4_ALPHA, opacity=1, emissive=None,
                     emissiveIntensity=spec.glow, seed=seed, sha256={})
        for channel,image in maps.items():
            name = f"{k}/{channel}.png"
            files[name] = png_bytes(name,image)
            entry[channel] = name
            entry["sha256"][channel] = hashlib.sha256(files[name]).hexdigest()
        require(sum(len(files[entry[ch]]) for ch in maps)<=V4_ALLOWANCE, f"{k} 超过 0.25 MB")
        digest = entry["sha256"]["albedo"]
        require(digest not in seen, f"{k} 重复贴图")
        seen.add(digest)
        manifest["extras"][k] = entry
    brightest = max(peak_luma,key=peak_luma.get)
    print(f"{len(peak_luma)} v4 albedos: peak sRGB luma {peak_luma[brightest]:.2f}/255 ({brightest})")


def build():
    """先在内存里验毕所有纹理，再一次写出；清单最后写，供打包器发现。"""
    finishes = city_finishes()
    manifest, files = header(), {}
    errors, ruler = {}, []

    def add(name, image):
        files[name] = png_bytes(name, image)
        return hashlib.sha256(files[name]).hexdigest()

    shared = shared_maps()
    for key, (stem, meters) in SHARED.items():
        name = f"_shared/{stem}.png"
        manifest["shared"][key] = dict(file=name, tileMeters=meters, sha256=add(name, shared[key]))
    for k in COLORS:
        entry = descriptor(k, finishes)
        maps = material_maps(k, entry["seed"])
        error, pitches = check_material(k, maps)
        errors[k] = error
        ruler.extend(pitches)
        for channel, image in maps.items():
            entry["sha256"][channel] = add(entry[channel], image)
        manifest["extras" if k in synth.EXTRA else "materials"][k] = entry

    require(len(files) == 176, "共享图、基础图或自发光图数量不符")
    append_regions(manifest, files)
    append_v4(manifest, files)
    data = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()
    require(sum(map(len, files.values())) + len(data) <= BYTE_LIMIT, "贴图库超过增量预算")
    worst = max(errors, key=errors.get)
    deviation, unit, pitch = max(ruler)
    print(f"{len(ruler)} ruler checks, max deviation {deviation:.2%} ({unit} {pitch:.3f} m), "
          f"max CIE76 {errors[worst]:.2f} ({worst})")
    return files, data


def verify(files, data):
    """将每个磁盘 PNG 和重新合成的内容比对，同时检查清单中的路径和哈希。"""
    path = OUT / "manifest.json"
    manifest = json.loads(path.read_bytes())
    require(manifest == json.loads(data), "清单与生成结果不一致")
    hashes = {info["file"]: info["sha256"] for info in manifest["shared"].values()}
    for section in ("materials", "extras"):
        for entry in manifest[section].values():
            hashes.update({entry[channel]: value for channel, value in entry["sha256"].items()})
    disk = {file.relative_to(OUT).as_posix() for file in OUT.rglob("*") if file.is_file()}
    require(disk == set(files) | {"manifest.json"} and files.keys() == hashes.keys(),
            f"贴图库文件集合与清单不同 {disk ^ (set(files) | {'manifest.json'})}")
    total = path.stat().st_size
    for name, digest in hashes.items():
        actual = (OUT / name).read_bytes()
        require(hashlib.sha256(actual).hexdigest() == digest, f"{name} SHA-256 不符")
        # PNG 的 IHDR 数据中，宽高之后第一个字节为通道位深。
        require(actual == files[name] and actual[24] == 8, f"{name} 内容或位深错误")
        with Image.open(BytesIO(actual)) as image:
            require(image.format == "PNG" and "gamma" not in image.info, f"{name} 不是无 gamma 的 PNG")
            validate_image(name, image)
        total += len(actual)
    require(total <= BYTE_LIMIT, "磁盘贴图库超过增量预算")
    emissive = sum(bool(e["emissive"]) for section in ("materials","extras")
                   for e in manifest[section].values())
    largest = max(files, key=lambda name: len(files[name]))
    print(f"OK: 46 + {len(manifest['extras'])} materials, {emissive} emissive, 5 shared. {len(files)} PNGs, {total:,} bytes "
          f"including manifest. Largest: {largest} ({len(files[largest]):,} bytes).")
    print("256x256 RGB(A)8, 2x2 clusters, wrap XY + corners, normals, ORM, colors, SHA-256 OK")


def overview(path):
    """离线检查用，2×2 拼接的交界线穿过每个方块中心。无需额外运行时资源。"""
    sources = [(k, OUT/k/"albedo.png") for k in (*COLORS,*REGIONS,*synth.V4)]
    sources.extend((key, OUT/"_shared"/f"{stem}.png") for key, (stem, _) in SHARED.items())
    cols, step = 8, 256
    width, height = step+10, step+32
    sheet = Image.new("RGB", (width*cols, height*((len(sources)+cols-1)//cols)), "#17191f")
    draw = ImageDraw.Draw(sheet)
    for i, (k, file) in enumerate(sources):
        x, y = i % cols*width+5, i//cols*height+5
        with Image.open(file) as source:
            sample = source.resize((N, N), Image.Resampling.NEAREST)
        for dx, dy in ((0, 0), (N, 0), (0, N), (N, N)):
            sheet.paste(sample, (x+dx, y+dy), sample if sample.mode == "RGBA" else None)
        draw.text((x+2, y+step+4), k, fill="#f3e5c5")
        if k in SURFACES:
            # 一格为 1 m，在每张样片标题的右侧绘出比例尺。
            end = x + step - 2
            start = end - N//SURFACES[k].meters
            draw.line((start, y+step+12, end, y+step+12), "#d8b483")
            for pos in (start, end):
                draw.line((pos, y+step+9, pos, y+step+15), "#d8b483")
            draw.text((start-24, y+step+4), "1m", fill="#d8b483")
    sheet.save(path, format="PNG", optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--regions", action="store_true", help="仅更新聚落与野地材质")
    mode.add_argument("--check", action="store_true", help="只读验收磁盘资源")
    mode.add_argument("--overview", type=Path, help="输出 2×2 平铺拼图至指定 PNG")
    args = parser.parse_args()
    if args.overview:
        overview(args.overview)
        return
    if args.regions:
        target = OUT/"manifest.json"
        catalog = json.loads(target.read_bytes())
        files = {}
        append_regions(catalog, files)
        for name,data in files.items():
            path = OUT/name
            path.parent.mkdir(parents=True,exist_ok=True)
            if not path.exists() or path.read_bytes()!=data:
                path.write_bytes(data)
        target.write_bytes((json.dumps(catalog,ensure_ascii=False,indent=2)+"\n").encode())
        print(len(REGIONS), "surfaces,", len(files), "PNGs")
        return
    files, manifest = build()
    if not args.check:
        for name, data in files.items():
            path = OUT/name
            path.parent.mkdir(parents=True, exist_ok=True)
            if not path.exists() or path.read_bytes()!=data:
                path.write_bytes(data)
        target = OUT/"manifest.json"
        if not target.exists() or target.read_bytes()!=manifest:
            target.write_bytes(manifest)
    verify(files, manifest)


if __name__ == "__main__":
    main()
