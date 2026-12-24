# Soul Paradise

**[下载 SillyTavern 角色卡 Soul-Paradise.png](https://github.com/Adirm007/Soul-Paradise/releases/latest/download/Soul-Paradise.png)**

夜历四百年。你可以从八座主城中的任意一座醒来，或在城外开始。街道、室内与野地在地图上相连。去面包街打工，攒钱租房，跟同伴搭船出海，或带灯走进城外的黑暗。地图行动和聊天会改变同一份世界。

## 第一次玩

1. 在装有[酒馆助手](https://github.com/N0VI028/JS-Slash-Runner)的 SillyTavern 中，把上面的 **PNG 原文件**作为角色卡导入。选「全部导入」，打开本卡单人聊天，按酒馆提示启用角色正则、接受内嵌世界书并确认运行本卡脚本。
2. 首次打开会自动下载、校验并缓存约 128 MB（122 MiB）的游戏资源。等聊天框上方出现「进入世界」，点进去选城启程。随时点「返回酒馆」接着聊。自由对话沿用你的酒馆模型配置。

只转发这一张 PNG 即可。发图时用原文件，聊天软件压缩图片会丢失卡片数据。无需另下清单、解压、运行命令或安装 EJS。下载失败点「重试」，已经校验的文件会保留。

## 存档和更新

请使用支持 WebAssembly、IndexedDB 和 WebGL 2 的浏览器。存档在**当前浏览器的酒馆站点数据**里，和聊天一一对应，请沿用原来的浏览器、酒馆地址和聊天。清理站点数据会丢档，单独备份酒馆聊天无法恢复地图。

点「检查内容更新」查找新版本。只改程序和画面的更新，确认后下载，下次打开本卡生效，进度照旧。换了世界内容的更新要重新下载并导入角色卡。**打开新卡后，旧聊天里的地图进度不再保留，请新建聊天开始。**想玩完手上的旅程，就先不换卡。查不到发行记录或校验失败时，继续使用现有版本。

## 维护

Node.js 24，运行 npm ci 和 npm run st:build。正式版本号由 package.json 的 stVersion 指定，version 字段保留给旧试玩回归。唯一玩家交付件位于 release/st/Soul-Paradise.png。fixed/ 是卡自动读取的版本资源及[第三方许可](fixed/NOTICE.txt)。项目原画、生成辅助美术和地图代码随本作分发，设计参考图不在发行内容内。

npm run st:test 覆盖实物卡、缓存、更新、浏览器 SQLite 和地图。npm run st:real -- "隔离宿主目录" 使用 SillyTavern 1.19.1、酒馆助手 4.13.0 和本机模拟补全，创建临时数据目录。发布前先提交源码和 fixed/，推送 main，执行 npm run st:publish -- --publish。发布器检查 GitHub 不可变设置、提交与附件 SHA-256，核对成功后从草稿发布，不覆盖旧版。

发布后可在上述隔离宿主命令末尾加 `--online`，从公开地址实测首启和检查更新。历史回归 `npm run check` 和 `npm run verify:docs` 还依赖完整制作目录中的旧卡、设计资料和验收记录，这些文件未纳入仓库。

[所有发行记录](https://github.com/Adirm007/Soul-Paradise/releases)
