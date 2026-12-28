export const formats = ["ttf", "woff", "woff2"] as const;
export type Format = (typeof formats)[number];
export type Lang = "zh" | "en";
export type Translate = (zh: string, en: string) => string;
export const sample = "风吹过山谷，Type 2026。";
export const sampleName = "NotoSC-800.ttf";
export const rules = {
  latin: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: " !\"#$%&'()*+,-./:;<=>?@[\\]^_" + String.fromCharCode(96) + "{|}~",
  cjkPunctuation: "，。！？：；、…—·“”‘’（）【】《》〈〉「」『』〔〕［］｛｝～﹏￥＃％＆＠＋－／＝＊｜　",
};
export type Rule = keyof typeof rules;
export const ruleKeys = Object.keys(rules) as Rule[];
export const ruleNames: Record<Rule, [string, string]> = {
  latin: ["英文字母", "A–Z, a–z"],
  numbers: ["数字", "Digits"],
  symbols: ["符号和空格", "ASCII symbols & space"],
  cjkPunctuation: ["中文标点", "Chinese punctuation"],
};

export function selection(text: string, selected: Rule[]) {
  const base = new Set<string>();
  for (const c of text) if (!/[\p{Cc}\p{Cs}\u2028\u2029]/u.test(c)) base.add(c);
  const typed = base.size;
  const gains = {} as Record<Rule, number>;
  for (const rule of ruleKeys) {
    let extra = 0;
    for (const c of rules[rule])
      if (!base.has(c)) {
        extra++;
        if (selected.includes(rule)) base.add(c);
      }
    gains[rule] = extra;
  }
  return { chars: [...base], typed, added: base.size - typed, gains };
}

export function extractText(fileName: string, bytes: ArrayBuffer) {
  if (!/\.(json|txt)$/i.test(fileName)) throw new Error("textType");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("encoding");
  }
  if (/\.json$/i.test(fileName)) {
    const stack: unknown[] = [];
    try {
      stack.push(JSON.parse(text));
    } catch {
      throw new Error("json");
    }
    const strings: string[] = [];
    while (stack.length) {
      const entry = stack.pop();
      if (typeof entry === "string") strings.push(entry);
      else if (entry && typeof entry === "object") {
        const values = Object.values(entry);
        for (let i = values.length - 1; i >= 0; i--) stack.push(values[i]);
      }
    }
    text = strings.join("\n");
  }
  if (!text.trim()) throw new Error("emptyText");
  return text.replace(/\r\n?/g, "\n");
}

export function formatBytes(bytes: number) {
  const unit = bytes >= 1048576 ? 1048576 : bytes >= 1024 ? 1024 : 1;
  return (
    (bytes / unit).toFixed(unit === 1 ? 0 : bytes / unit >= 100 ? 0 : 1) +
    " " +
    (unit === 1 ? "B" : unit === 1024 ? "KB" : "MB")
  );
}
export function unicode(c: string) {
  return "U+" + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0");
}
export function cleanStem(name: string) {
  return name
    .trim()
    .replace(/\.(woff2?|ttf|otf)$/i, "")
    .replace(/[\p{Cc}\p{Cs}\p{Cf}<>:"/\\|?*]/gu, "-")
    .replace(/^\.+/, "")
    .replace(/[. ]+$/, "");
}
export function outputName(stem: string, format: Format) {
  return (Array.from(cleanStem(stem)).slice(0, 60).join("") || "font-subset") + "." + format;
}
export function cssFor(filename: string, format: Format, weight: string) {
  return (
    '@font-face {\n  font-family: "Font Wash";\n  src: url("./' +
    encodeURIComponent(filename) +
    '") format("' +
    (format === "ttf" ? "truetype" : format) +
    '");\n  font-weight: ' +
    weight +
    ";\n  font-display: swap;\n}"
  );
}
export type Info = {
  points: Uint32Array;
  outline: "TrueType" | "CFF" | "CFF2";
  glyphs: number;
  weight: string;
  axes: string[];
};
export type Stage = "inspect" | "subset" | "pack" | "verify" | "render";
export type Job =
  | { buffer: ArrayBuffer; kind: "inspect" }
  | { buffer: ArrayBuffer; kind: "export"; format: Format; points: number[] };
export type WorkResult = { info: Info; buffer?: ArrayBuffer };
export type Reply = { stage: Stage } | { result: WorkResult } | { error: string };
export const messages = {
  noInk: ["所选内容没有可见字形，请添加文字。", "No visible outlines. Add some text."],
  badFont: [
    "字体无法读取。请选择有效的 TTF、OTF、WOFF 或 WOFF2 单字体文件。",
    "Choose a valid single TTF, OTF, WOFF or WOFF2 font.",
  ],
  large: ["字体太大。请选择解包后不超过 48 MB 的单字体文件。", "Choose a single font up to 48 MB unpacked."],
  outline: ["这款字体没有支持的 TrueType 或 CFF 轮廓。", "Use a font with TrueType or CFF outlines."],
  cff: [
    "CFF 轮廓不能无损转为 TTF。请选择 WOFF 或 WOFF2 保留原轮廓。",
    "CFF outlines cannot be preserved in TTF. Select WOFF or WOFF2.",
  ],
  invalid: [
    "浏览器无法加载此字体。请换用其他文件。",
    "Your browser could not load this font. Choose a different file.",
  ],
  wasm: ["本机字体引擎加载失败，请重试或改用其他格式。", "Font engine unavailable. Retry or switch formats."],
  failed: [
    "子集生成失败。请缩小字符范围或更换字体。",
    "Could not subset this font. Try fewer characters or another font.",
  ],
  timeout: [
    "处理超时。可重试、减少字符或更换格式。",
    "Timed out. Retry with fewer characters or a different format.",
  ],
  lost: [
    "导出文件丢失原有字符，已阻止下载。请更换格式。",
    "The output lost characters. Download blocked. Try another format.",
  ],
  layout: [
    "导出轮廓、字重轴或排版与原字体不一致，已阻止下载。",
    "Output outlines, axes or metrics changed. Download blocked.",
  ],
  output: [
    "导出文件无法通过读回或浏览器加载验证，已阻止下载。请更换格式。",
    "Output could not be decoded or loaded. Download blocked. Try a different format.",
  ],
  textType: ["请选择一个 TXT 或 JSON 文件。", "Choose one TXT or JSON file."],
  encoding: ["请提供 UTF-8 编码的文案。", "Use a UTF-8 text file."],
  json: ["JSON 格式有误，请检查后重试。", "Invalid JSON. Check the file and try again."],
  emptyText: [
    "没有可导入的非空文案。JSON 只读取字符串值。",
    "No text to import. Only string values are read from JSON.",
  ],
  textLimit: ["请将文案文件拆分为 2 MB 以内的小文件。", "Split text files into parts of 2 MB or less."],
  many: ["请一次选择一个文件。", "Please choose one file at a time."],
} as const;
export function explain(t: Translate, code: string) {
  const [zh, en] = Object.hasOwn(messages, code) ? messages[code as keyof typeof messages] : messages.failed;
  return t(zh, en);
}
