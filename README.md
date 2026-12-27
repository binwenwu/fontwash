# Font Compressor · 字体洗衣店

用 Next.js 和 Web Worker 在浏览器本地生成字体子集。打开页面即可用示例字体试洗。应用只在本地记住界面语言，不保存用户字体和文案。首次加载页面、示例字体和 WASM 需要能访问本机服务。

## 使用

1. 点卡带或把一个字体拖到机身上。换入本机字体时会清除未编辑的示例文案。
2. 编辑纸卷，或从“导入”添加 UTF-8 TXT / JSON。JSON 递归提取字符串值，导入时可选合并或替换。单个文案文件上限 2 MiB。
3. 点顶部提手或字符数，选择额外保留的字母、数字、符号和空格、中文标点。按 Unicode 码点去重，保留组合符，忽略制表符、换行和控制字符。
4. 点指示灯查看缺字，点列表项定位原文。原字体缺少部分字符时须确认仅导出已覆盖部分。系统补字只用于显示。
5. 点格式名称、拖动旋钮或用方向键选格式。按蓝键开始，纸卷内也可按 ⌘/Ctrl + Enter。处理中再按一次或按 Esc 可取消。
6. 点击或下拉小票下载，可重复操作。舱门按钮打开同字号对照、改名和 `@font-face` 复制。把生成的字体放在 CSS 文件同一目录。改文案、规则、格式或字体都会撤销上次输出。

## 格式与校验

支持单字体 TTF、OTF、WOFF、WOFF2。按内部轮廓决定输出格式。TrueType 轮廓可导出 WOFF2、WOFF、TTF。CFF 和 CFF2 只提供保留原轮廓的 WOFF2、WOFF。实测覆盖 TrueType、可变 TrueType 及 CFF，尚未实测 CFF2。暂不支持字体集合、纯位图字体或只含非标准字符映射的文件。文件和解包后的尺寸上限各为 48 MiB，每个读取或导出任务最多运行 60 秒。

- `src/workers/` 用 HarfBuzz Subset 保留所需布局、名称和可变轴，用 pako 和 Google WOFF2 编解码。只使用 fonteditor-core 附带的 WOFF2 驱动，不使用其字体转换逻辑。
- 独立解析导出文件的 Unicode cmap 格式 4 / 12、水平字宽、TrueType 轮廓数、字重与可变轴。浏览器再加载两份字体，检查可见墨迹和文本宽度。验证失败不会提供下载。复杂文字塑形、变体选择序列、彩色字形与所有轴实例的表现仍需按使用场景复查。
- `src/components/laundry/` 包含机身、滚筒、音效、操作控件、设置和任务生命周期。旧版 Python/PyQt 实现保留在 `legacy-python/`。

## 本地运行与验证

使用 Node.js 20.19.0 或更高版本。测试需要本机有 Playwright Chromium，也可用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 指定浏览器路径。

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

开发地址为 [http://127.0.0.1:3000](http://127.0.0.1:3000)。验证生产构建时先停掉开发服务，运行以下命令。

```sh
npm run lint
npm run build
npm run start -- --hostname 127.0.0.1 --port 3000
```

在第二个终端运行 `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e`。用例覆盖 Unicode 与规则、原文定位、异常阻断、中断和重试、真实下载、断网重载、资源释放、语言和多种视口。

## 本地资源与许可

- `public/fonts/NotoSC-800.ttf` 是 [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) 的 OFL 1.1 示例子集。使用 fontTools 提取 GB 2312 一级汉字及部分拉丁、组合符、标点、全角和扩展字符，实例化字重 800，内部名称改为 Laundry SC ExtraBold。共 4,201 个码点。使用其他文案时请先检查覆盖。
- `public/hb-subset-1.6.4.wasm` 取自 [harfbuzzjs](https://github.com/harfbuzz/harfbuzzjs) 1.6.4 的 `dist/harfbuzz-subset.wasm`。项目原有的 `public/woff2.wasm` 配合锁定的 fonteditor-core 使用。许可文本见 [public/licenses](public/licenses)。
- [tests/fixtures](tests/fixtures) 内的两个测试子集源于 OFL 1.1 的 Noto Sans 和 Noto Sans CJK SC，随附许可。请自行确认所选字体的修改、嵌入及分发许可。
