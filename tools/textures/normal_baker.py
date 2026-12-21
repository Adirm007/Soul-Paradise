"""周期高度场烘焙。仅依赖 NumPy 和 Pillow，行 0 是纹理顶部。

bake(height, roughness, metallic, strength) -> (normal, orm) 两个 RGB8 数组。
高度为线性浮点数，白高黑低。strength 为单位高度对应的逻辑像素数。
直接运行 python -B normal_baker.py --self-test 可检查方向、接缝与打包。
"""
import argparse
import numpy as np
from PIL import Image


def _shift(field, dx, dy):
    """邻点坐标向右、向下为正，两个方向均环绕。"""
    return np.roll(field, (-dy, -dx), axis=(0, 1))


def _sobel(field, step):
    # 分离 1:2:1 平滑核与中心差分，除以跨度后斜率与采样半径无关。
    sx = _shift(field, 0, -step) + 2 * field + _shift(field, 0, step)
    sy = _shift(field, -step, 0) + 2 * field + _shift(field, step, 0)
    return ((_shift(sx, step, 0) - _shift(sx, -step, 0)) / (8 * step),
            (_shift(sy, 0, step) - _shift(sy, 0, -step)) / (8 * step))


def _normal(field):
    dx, dy = np.zeros_like(field), np.zeros_like(field)
    for radius, weight in ((1, .70), (2, .21), (4, .09)):
        gx, gy = _sobel(field, radius)
        dx += gx * weight
        dy += gy * weight
    # PNG 的行号向下递增，OpenGL 切线空间的 +V 朝上。
    xyz = np.stack((-dx, dy, np.ones_like(dx)), axis=-1)
    return xyz / np.linalg.norm(xyz, axis=-1, keepdims=True)


def _visibility(field):
    # 八向地平线采样。相对两向的坡度相抵，使平整斜面仍然敞亮。
    blocked = np.zeros_like(field)
    for dx, dy in ((1, 0), (0, 1), (1, 1), (1, -1)):
        peaks = []
        for sign in (-1, 1):
            horizon = np.full_like(field, -np.inf)
            for radius in (1, 2, 4, 8):
                d = radius * sign
                delta = _shift(field, d * dx, d * dy) - field
                slope = delta / (radius * (dx*dx + dy*dy)**.5)
                np.maximum(horizon, slope, out=horizon)
            peaks.append(np.arctan(horizon))
        blocked += np.maximum(0, peaks[0] + peaks[1] - .035)
    return np.clip(1 - blocked * (1.25 / (4 * np.pi)), .24, 1)


def _encode(channel):
    return np.rint(np.clip(channel, 0, 1) * 255).astype(np.uint8)


def bake(height, roughness=.75, metallic=0., strength=3.):
    """按 [AO, roughness, metallic] 打包线性 ORM。后两项可为标量或同尺寸数组。"""
    field = np.asarray(height, dtype=np.float32)
    if field.ndim != 2 or min(field.shape) < 2 or not np.isfinite(field).all():
        raise ValueError("height 需要有限的二维高度场")
    if not np.isfinite(strength) or strength < 0:
        raise ValueError("strength 需要非负有限数值")
    field = field * strength
    r, m = (np.broadcast_to(np.asarray(v, dtype=np.float32), field.shape)
            for v in (roughness, metallic))
    if not (np.isfinite(r).all() and np.isfinite(m).all()):
        raise ValueError("粗糙度与金属度需要有限数值")
    normal = _encode(.5 + .5 * _normal(field))
    orm = _encode(np.stack((_visibility(field), r, m), axis=-1))
    return normal, orm


def self_test():
    y, x = np.indices((32, 48))
    h = (x + y) / 32.
    n, orm = bake(h, .5, .25)
    if not (n[16, 20, 0] < 127 < n[16, 20, 1] and tuple(orm[16, 20]) == (255, 128, 64)):
        raise AssertionError("OpenGL 法线轴或 ORM 通道错误")
    h = np.ones_like(h)
    h[:, 0] = 0
    n, orm = bake(h)
    if not (n[0, -1, 0] > 128 > n[0, 1, 0] and orm[0, 0, 0] < orm[0, 1, 0]):
        raise AssertionError("跨界凹槽采样或遮蔽错误")
    for single, repeated in zip((n, orm), bake(np.tile(h, (2, 2)))):
        np.testing.assert_array_equal(np.tile(single, (2, 2, 1)), repeated)
    print("OK: Sobel +Y / wrap / AO / ORM")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("height", nargs="?", help="8 位灰度高度图")
    parser.add_argument("--strength", type=float, default=3.)
    parser.add_argument("--roughness", type=float, default=.75)
    parser.add_argument("--metallic", type=float, default=0.)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
    elif args.height:
        from pathlib import Path
        src = Path(args.height)
        with Image.open(src) as image:
            heights = np.asarray(image.convert("L"), dtype=np.float32) / 255
        outputs = bake(heights, args.roughness, args.metallic, args.strength)
        for suffix, data in zip(("normal", "orm"), outputs):
            Image.fromarray(data).save(src.with_name(f"{src.stem}_{suffix}.png"))
    else:
        parser.error("指定高度图路径或 --self-test")

