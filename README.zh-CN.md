> **维护地址已变更。** [查看新版源码和文档](https://github.com/duyuuu2159/duyu-offline/blob/main/apps/gridglyph/README.zh-CN.md) · 本仓库保留原有版本与提交记录。

# Gridglyph · 像素字库工坊

[English](README.md) · [格式与算法](docs/format.md) · [示例工程](examples/orchard.gridglyph.json) · [MIT](LICENSE)

**画一个字，马上用它排版，再把它导出为真正的 TTF 字体。** 每个字使用 16 × 16 网格，内置原创的 Orchard Pixel 字体，121 个字符均可编辑。运行无需服务器、账号、安装包或网络。

![正在修改 Orchard Pixel 的字母 A](docs/desktop-zh.png)

## 第一次使用

双击单文件版 **gridglyph.html**，或将源码完整解压后打开 **index.html**，保留相邻的 `src/` 目录。

1. 给大写 A 补一笔，观察字样。右键拖动擦除，触屏可选橡皮。填充切换整个四连通区域，直线和矩形在松手时完成。
2. 复制现有字形，切到另一个字符后粘贴。点「+」可加入单个字符或输入 `U+03A9` 等编码。平移会裁掉越界像素，随时可以撤销。
3. 点标题栏中的字体名，给新设计改名。橙线是基线。按字形宽度排版时会裁去左右空白再添加字间距；等宽模式保留它在网格中的水平位置，空格也占相同宽度。
4. 点「保存工程」下载可编辑 JSON，之后从「文件 → 打开工程」恢复。程序不会上传内容、安装字体或自动保存。关闭前请确认文件已下载。
5. 点「导出字体」，浏览器会尝试用刚构建的真实字体显示字样。可以下载 **TTF 字体**、**SVG 图集**、**1280 × 720 PNG 海报**和**工程 JSON**。配色和预览文字只影响 PNG，不保存在工程或字体中。

**一次建好一段文字的字位：** 将标题粘贴到「实时字样」，点「补建」批量添加缺少的空字形。重复文字只加一次，不改已有笔画。点「定位空字形」逐个绘制；开始落笔前可一次撤销整批。超过 512 字上限时不会部分写入，请缩短字样再试。

[真实字体预览](docs/font-preview.png) · [手机布局](docs/mobile-zh.png) · [英文布局](docs/desktop-en.png)

### 快捷操作

- 数字 1 至 5 切换画笔、橡皮、填充、直线和矩形。左右方括号切换可见的字符。
- 聚焦画布后，方向键移动光标，空格切换像素；Shift 加方向键平移字形。
- Ctrl / ⌘ + Z 撤销，加 Shift 重做，最多保留 100 次编辑。Ctrl / ⌘ + S 保存工程。

每个工程可包含 1 至 512 个显式字符，另生成缺字标记和空格。每个字符一个 Unicode 码位，不接受控制字符、分隔符、代理码位或非字符。不导入现有字体，不支持字偶距、连字、彩色字形、微调指令或复杂文字整形。内置样本包含可见 ASCII、精选符号、12 个汉字和幼苗图案，不是完整中文字库。导出字体前至少要画一个像素。发布前请在实际使用的软件中复核。

## 命令行和开发

需要 Node.js 20 或以上，不用安装运行依赖：

```sh
node tools/render.cjs examples/orchard.gridglyph.json orchard.ttf
node tools/render.cjs examples/orchard.gridglyph.json sheet.svg
node tools/inline.cjs gridglyph.html
npm test
npm pack
```

构建命令只创建新文件，目标已存在时请换名。命令行读取不超过 1 MiB 的 UTF-8 JSON 工程，成功退出 0，错误退出 2。安装本地 npm 包后可用 `gridglyph input.gridglyph.json output.ttf`。模块调用示例见[英文文档](README.md)。

浏览器复测需 Node 能加载 `playwright-core`，将 `BROWSER_EXE` 指向 Chromium 或 Edge，`STUDIO_PATH` 指向待测 HTML，`QA_OUT` 指向专用可覆盖目录（默认 `dist/qa`）。独立复核需 Python、fontTools 和带 FreeType 的 Pillow。

```sh
node tests/browser.cjs
python tests/inspect_font.py dist/qa/orchard.ttf dist/qa/orchard.gridglyph.json
python tests/inspect_font.py dist/qa/changed.ttf dist/qa/changed.gridglyph.json
node tests/stress.cjs
python tests/inspect_font.py dist/stress/mono.ttf dist/stress/mono.json
python tests/inspect_font.py dist/stress/proportional.ttf dist/stress/proportional.json
```

复核脚本检查字符映射、步进宽度、左侧留白和字体表校验值，并在 16 ppem 下将每个字渲染出来与原工程逐像素比对。两种压力样本各含 512 个字符，覆盖棋盘格、对角线与极端间距。

源码与内置 Orchard Pixel 原创设计采用 [MIT 许可](LICENSE)。再分发原作或其实质性部分时请附许可声明。请只发布有权使用的设计。欢迎附回归用例贡献改进，并同步维护中英文界面。
