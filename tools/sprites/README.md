# 人形精灵生产手册

[看三套标杆与时序](../../docs/sprite-overhaul/README.md) · [离线画册](../../docs/sprite-overhaul/index.html) · [32 + 18 + 6 选型](../../docs/sprite-overhaul/worldbook.md)

所有命令从 Soul Paradise 根目录运行。已使用 Python 3.14.0、Pillow 12.2.0、NumPy 2.5.4、Node v24.22.1 与 Blender 4.5.14 LTS。生产环境不需要网络、模型或 GPU。源码内的像素簇、骨架与配色为本项目绘制。参考图不参与采样或生成。

## 重现三套标杆

```powershell
python -B tools/sprites/sprites.py
python -B tools/sprites/check.py --report docs/sprite-overhaul/quality.json
python -B tools/sprites/review.py
```

第一个命令重绘 docs/sprite-overhaul 下三张同名图集，第二个命令校验当前 JS 数据与图集，第三个命令输出 4× PNG、GIF 和画册时序并回读动图。浏览器原生打开本地 index.html 即可对照。PNG 及 GIF 来源均为自绘的原格数据，动态手持装备独立于人形图层。

## 何时重烘焙

已提供 [tracks.json](tracks.json)，换服饰和配色直接出图。变更动作表、身形、握点或肢段时运行下列命令，再重现标杆。

```powershell
& '..\Blender\blender-4.5.14-windows-x64\blender.exe' -b -t 1 --factory-startup --python-exit-code 1 -P tools/sprites/bake.py
```

在末尾追加 `-- --blend` 可另存仅供检查的 guides.blend，内含 352 帧骨骼与四机位变换。用全新后台场景启动。这个中间文件不进运行清单。

- [source.mjs](source.mjs) 读取现有 17 组 clips、88 个 poses、48 个 idleSlots，用 [anchors.js](anchors.js) 得到常规、child、granny、liftwright 与 lamplighter 的握点。本人右手 R 正面在屏幕左，背面在右。
- [bake.py](bake.py) 在 Blender 的三维坐标中约束肘膝，使用正交相机矩阵把髋、肩、颈、头、肘膝和四肢接触点投到 64 格网。烘焙仅保留相对常规身形变化过的关节。检查骨架可见的是动作导引，衣发和五官由像素母稿提供。
- [pixel.py](pixel.py) 管理六阶色表与整数笔，暖色提亮迎光折点，以源色混合深紫描 1 px 外沿，清除游离像素。透明边禁止插值。十六进制颜色在 RGB 空间定义，六阶从接缝、阴影、固有色到受光、高光和最高亮点。
- [heads.py](heads.py) 的正、侧、后发片为手绘数字格，单个数字即一像素，点号为透下层。眼睛占两列，睁眼时一格高光，眼睑按 poses 最后一项开合。角色左右非对称饰物独立定位。
- [wardrobe.py](wardrobe.py) 与 [sprites.py](sprites.py) 依照关节、方向及动作调整腿、靴、衣面、手臂、腰带、围巾、发尾与工具前后遮挡。最后两张倒地改用屈膝和横卧接触姿势，头部按整格转向。角色在地图上始终是二维图。

## 批量生产

传入 UTF-8 JSON 数组。写入目录由各制作人按分工指定，输出会覆盖该目录内同键 PNG。以下为配方格式，键使用各自负责的角色名。

```json
[
  {"key":"traveler_m1","hair":"silver","cut":"tuft","coat":"ocean","accent":"ruby","eyes":"42bbb4","bag":true},
  {"key":"traveler_f1","hair":"scarlet","cut":"wave","coat":"violet","accent":"wine","eyes":"51b1df","collar":"fur","hem":"pleat","hat":"feather","skin":"rose","cape":true}
]
```

```powershell
python -B tools/sprites/sprites.py --recipes $recipes --out $out
$files = Get-ChildItem -LiteralPath $out -Filter '*.png' -File | Select-Object -ExpandProperty FullName
python -B tools/sprites/check.py @files
```

此例的输出目录仅含人形图集。混合目录请只传本次生产的精灵图路径。检查报错中的整数是整张图帧号，除 88 的商为方向号，余数为动作格号。

|Look 字段|内置值|
|---|---|
|key|文件主名，首字符小写字母，其余为小写字母、数字或下划线。特殊身形按此项匹配|
|hair、coat、accent|见 pixel.tones，包括 silver、scarlet、indigo、ocean、ruby、wine、jade、violet、brass、sand、leather、steel、night、ribbon、honey、chestnut、blond、ice、pine、teal|
|skin、eyes|light、rose、warm、umber、porcelain。eyes 是六位 RGB 字符串|
|cut|tuft、wave、swept、bob、crop|
|tail|空、bun、braids、ponytail、long|
|collar、hem|scarf、fur、plate、plain。下摆 split、pleat、robe、apron、short|
|hat、ears、prop|内置 feather。耳角 elf、fox、horn。道具 lamp，其余自绘|
|cape、bag、beard、gloves|布尔值。wide 为肩宽增加的像素，建议 0 或 1|

同一职业需重新设计头部与道具轮廓，调色只能作为补充。内置元素之外的服饰、耳角、工具请用下一节的绘制回调，额外的名称本身不会产生像素。

## 扩展职业物件

在各自获准目录中编写生产脚本，导入本目录。下例说明如何把独立绘制的肩章、短笔和扣子加到现有母稿，不修改公共脚本。

```python
from pathlib import Path
import sys
sys.path.insert(0, str(Path('tools/sprites').resolve()))
from sprites import Look, export, Pen, tones
from pixel import gold, hide, ramp

tones['slate'] = ramp('19172a 29223e 3b4161 626589 8b97aa b4cec9')

def accessories(stage, a):
    if stage == 'coat':
        a.pen('Rs').grid(-1, 0, gold, '.4. 343 .2.')
    if stage == 'head' and a.side != -1:
        pen = a.pen('head', -1 if a.back or a.side else 1)
        pen.line(hide[0], (6, 2), (9, -3), width=2)
        pen.line(gold[3], (6, 1), (9, -3))
    if stage == 'tool':
        pen = a.pen('Rw', -1 if a.side == 1 or a.back else 1)
        pen.grid(-3, 0, hide, '2342 3322 2221 2111')
        pen.pixel(gold[4], -2, 1)

def make(out):
    look = Look('clerk','chestnut','crop','slate','sand','62afa6',
                collar='plain',hem='short',gloves=False)
    return export(look, out, accessories)
```

回调顺序为 behind（身体之后）、coat（衣面）、head（五官和发型完成）、tool（仅常规 0–37）、top（最前）。横卧帧仅接收 head 回调，坐标相对头中心，头饰会一并转向。a.side 值依右、左、正背为 1、−1、0，a.back 为布尔，a.slot 为方向内格号，a.wind 与 a.blink 为衣摆和眼睑相位。a.j 含 head、collar、hip 和 R/L 前缀的 s 肩、e 肘、w 腕、h 髋、k 膝、a 踝。a.pen('Rw') 创建腕点局部笔，Pen(a.im) 创建全格笔。仅用整数坐标，避免不透明像素碰到格边或越过脚线。

## 交付闸口

1. 每次批量调用 check.py，核对活体动作表与烘焙一致。检查规格、四向差异、待机与行走变化、靴底稳定、握点非空、连通、透明度和脚线。失败定位到图集具体帧，修母稿再生成。三套标杆另查眼部高光，特殊帽檐与面具需人工看图。
2. 先看 1× 识别速度，再放大看眼睛与发际、手臂和工具、背影与披风。帧内不允许浮点噪声、深色物件吞脸、两靴粘连或左右持物手互换。对照静帧、播放循环和落地末帧。定稿后由各线在其范围内写入运行资源。
3. 接线时复制 anchors.js 的导出函数到 motion.js，保留接收方的 poses 定义，不复制 import。人形合成框建议 88 × 80，偏移 (12,8)，base=68/80，height=80/cell.unit，dye 处理 64 × 64。腰挂点随新脚点换算。保留 equipment 40 × 40、creatures 原格式。近景、缩放、光源、选取与实机动效由集成环节核查。
