# Font Wash · 海边邮局

在 [Font Wash 海边邮局](https://fontwash.cd404.com/) 把字体精简成一封信需要的字符。点桌上的打字机走近，也可以直接进入 [桌边](https://fontwash.cd404.com/?view=desk) 或 [基础模式](https://fontwash.cd404.com/?mode=basic)。字体和文字在浏览器本地处理。

[![海边邮局全景，窗前的打字机和远处的灯塔](docs/screenshots/post-office.webp)](https://fontwash.cd404.com/)

## 寄出第一封信

1. 直接用「见字如面 / Dear June,」试用。点航空信笺编辑，或把文字粘到右上角「文案与规则」的全文编辑框。桌上的信束也能打开这个窗口。
2. 点字带抽屉换用打字、宋体或黑体，点「换字体」或拖入一个本地字体。换入本地字体时会清除未编辑的示例句。要试原来的示例，打开「文案与规则」底部的「试用经典文案和黑体」。
3. 可拖入或选取 UTF-8 TXT / JSON，单个文件上限 2 MiB。JSON 递归提取字符串值并换行连接。选合并或替换，再按需勾选英文字母、数字、符号和空格、中文标点。按 Unicode 码点去重，保留组合符和空格，跳过控制字符、无效代理项、换行和制表符。长文在纸上显示光标附近，对照框展示开头一段，处理使用全文。
4. 点桌上的邮戳或「查缺字」查看覆盖。点缺字定位原文，规则额外带入的字符单独标明。没有可见覆盖时停止，部分覆盖须确认后才能导出。系统补字只用于显示。
5. 点按或拖动机身拨杆选格式。下拉或点按红杆压缩，键盘也可用 ⌘/Ctrl + Enter。处理中可取消或按 Esc。点回执或向下拖动下载，可重复领取。改动文案、规则、格式或字体后，上次的结果自动失效。
6. 在「校样 / 对照 · CSS」查看同字号的原字体和已下载格式的子集，核对体积、耗时、字形数，改文件名或复制 `@font-face`。回执上的 CSS 也可直接复制。把下载文件放在样式表所在目录。

<p align="center">
  <a href="docs/screenshots/typewriter-receipt.webp"><img src="docs/screenshots/typewriter-receipt.webp" width="600" alt="打字机近景与盖好邮戳的字体压缩回执"></a>
  <a href="docs/screenshots/mobile.webp"><img src="docs/screenshots/mobile.webp" width="156" alt="手机竖屏下，字带抽屉移到键盘下方"></a>
</p>

Tab 可依次访问操作，格式控件支持方向键、Home 和 End。输入时可点「完成」收起软键盘。左上角可返回全景、静音和复位。界面支持中文和英文。开启减少动效时，镜头直接切换。基础模式保留相同的 Worker、编辑、覆盖检查、对照和下载功能。

## 本地启动

需要 Node.js 20.19.0 或更高版本。在新副本中先安装锁定的依赖。

```sh
npm ci
npm run typecheck
npm run lint
npm run build
npm run start -- -H 127.0.0.1 -p 3000
```

开发时使用 `npm run dev -- --hostname 127.0.0.1`。生产构建使用标准 `next build`，生成的 `.next` 目录由 `next start` 读取。

在另一终端执行 `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e`。测试需要 Playwright Chromium，可用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 指定浏览器。用例覆盖全景、近景、触屏、键盘、基础模式、字符选择、异常恢复、实际下载与字体读回。

## 本地处理与限制

- 首页由 `src/components/font-compressor.tsx` 装配。三维场景按需加载，透视镜头和拾取位于 `src/components/post/scene`。工具、信件夹、字体任务和音效分别封装。页面隐藏或信件夹打开时暂停场景，关闭场景时清理纹理、网格、渲染目标和监听器。WebGL 2 无法使用或启动超时时自动切到基础模式。
- 只在本地记住界面语言。字体、文字和结果保存在浏览器内存中，页面重载前请下载需要的结果。示例、场景和 WASM 从本站加载。文件在本机处理，邮戳和回执只表示处理状态。
- 输入支持单字体 TTF、OTF、WOFF 和 WOFF2。TrueType 轮廓可导出 WOFF2、WOFF、TTF，CFF 和 CFF2 保留原轮廓并禁用 TTF。暂不支持字体集合、纯位图或只有非标准字符映射的文件。文件和解包后上限各 48 MiB，每项读取或导出任务最长 60 秒。
- `src/workers/` 通过 HarfBuzz Subset 保留所需布局、名称和可变轴，用 pako 和 Google WOFF2 编解码。仅使用 fonteditor-core 的 WOFF2 驱动。导出后重读字符映射、水平字宽、TrueType 轮廓数、字重和可变轴。浏览器再核验墨迹与排版宽度，未通过则不给出下载。实测覆盖 TrueType、可变 TrueType 和 CFF。CFF2、复杂文字、变体选择序列、彩色字形及特殊轴实例仍需专项复查。

## 示例与资源

- `public/fonts/NotoSC-800.ttf` 是 [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) 的示例子集，包含 4,201 个码点。`June.ttf` 在该子集上换用 [Courier Prime Bold](https://github.com/google/fonts/tree/main/ofl/courierprime) 的拉丁字形。默认 `public/seaside/Harbor.woff2` 使用 June 的字符范围，包含 [Noto Serif SC](https://fontsource.org/fonts/noto-serif-sc) 和 Courier Prime 常规字形。铭牌轮廓取自 [Great Vibes](https://fontsource.org/fonts/great-vibes)，[木纹](https://threejs.org/examples/textures/hardwood2_diffuse.jpg) 为本地副本。
- `public/hb-subset-1.6.4.wasm` 来自 harfbuzzjs 1.6.4，项目内的 `public/woff2.wasm` 配合锁定的 fonteditor-core 使用。授权文本见 [public/licenses](public/licenses) 和 [tests/fixtures](tests/fixtures)。后者含 OFL 1.1 的 Noto Sans 和 Noto Sans CJK SC 测试子集。请确认自选字体的修改、嵌入及分发许可。
