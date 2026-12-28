import type { Info, Job, Reply, Stage, WorkResult } from "./font-model";

export type Loaded = { face: FontFace; info: Info; buffer: ArrayBuffer };
export type Source = Loaded & { name: string; sample: boolean; coverage: Set<number> };
export type Product = Loaded & { url: string };

function work(job: Job, signal: AbortSignal, report: (stage: Stage) => void) {
  return new Promise<WorkResult>((resolve, reject) => {
    signal.throwIfAborted();
    const thread = new Worker(new URL("../workers/font-compressor.worker.ts", import.meta.url), {
      type: "module",
    });
    function stop() {
      signal.removeEventListener("abort", abort);
      thread.terminate();
    }
    function abort() {
      stop();
      reject(signal.reason);
    }
    signal.addEventListener("abort", abort, { once: true });
    thread.onerror = () => {
      stop();
      reject(new Error("wasm"));
    };
    thread.onmessage = ({ data }: MessageEvent<Reply>) => {
      if ("stage" in data) {
        report(data.stage);
        return;
      }
      stop();
      if ("error" in data) reject(new Error(data.error));
      else resolve(data.result);
    };
    thread.postMessage(job, [job.buffer]);
  });
}

let serial = 0;
async function load(buffer: ArrayBuffer, info: Info, signal: AbortSignal, code: string): Promise<Loaded> {
  signal.throwIfAborted();
  const face = new FontFace("FontWash" + ++serial, buffer, { weight: info.weight });
  try {
    await face.load();
  } catch {
    throw new Error(code);
  }
  signal.throwIfAborted();
  document.fonts.add(face);
  return { face, info, buffer };
}
export function release(item?: Loaded | null) {
  if (!item) return;
  document.fonts.delete(item.face);
  if ("url" in item) URL.revokeObjectURL(String(item.url));
}
export async function openFont(
  file: File,
  isSample: boolean,
  signal: AbortSignal,
  report: (stage: Stage) => void,
): Promise<Source> {
  if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) throw new Error("badFont");
  if (file.size > 48 * 1024 * 1024) throw new Error("large");
  const buffer = await file.arrayBuffer();
  const { info } = await work({ kind: "inspect", buffer: buffer.slice(0) }, signal, report);
  const loaded = await load(buffer, info, signal, "invalid");
  return { ...loaded, name: file.name, sample: isSample, coverage: new Set(info.points) };
}

// 分批栅格化，直接对比浏览器解码后的两份字体。组合符、空格等无墨迹字符不单独判错。
async function compare(source: Loaded, output: Loaded, chars: string[], text: string, signal: AbortSignal) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 112;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("output");
  const ink = (font: Loaded, c: string) => {
    ctx.font = "64px " + font.face.family;
    const m = ctx.measureText(c);
    ctx.clearRect(0, 0, 112, 112);
    ctx.fillText(
      c,
      56 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
      56 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    );
    const data = ctx.getImageData(0, 0, 112, 112).data;
    let pixels = 0;
    for (let i = 3; i < data.length; i += 4) pixels += data[i];
    return { width: m.width, pixels };
  };
  let anyInk = false;
  for (let i = 0; i < chars.length; i++) {
    if (i % 96 === 0) {
      await new Promise((r) => setTimeout(r, 0));
      signal.throwIfAborted();
    }
    const c = chars[i],
      a = ink(source, c),
      b = ink(output, c);
    if (a.pixels && !b.pixels) throw new Error("lost");
    if (
      Math.abs(a.width - b.width) > 0.12 ||
      Math.abs(a.pixels - b.pixels) > Math.max(480, a.pixels * 0.06)
    )
      throw new Error("layout");
    if (a.pixels && !/\s/u.test(c)) anyInk = true;
  }
  if (!anyInk) throw new Error("noInk");
  // 再查完整的文字序列，发现连字、字偶距等单字符校验看不到的变化。
  const kept = new Set(chars);
  // 限制每批的字数，避免大文件创建数百万个临时字符串，批次之间允许取消。
  let run = "",
    processed = 0;
  function check() {
    if (run.length > 1) {
      ctx!.font = "64px " + source.face.family;
      const expected = ctx!.measureText(run).width;
      ctx!.font = "64px " + output.face.family;
      if (Math.abs(ctx!.measureText(run).width - expected) > 0.25) throw new Error("layout");
    }
    run = "";
  }
  for (const c of text) {
    if (!kept.has(c)) check();
    else run += c;
    if (run.length >= 4096) check();
    if (++processed % 32768 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      signal.throwIfAborted();
    }
  }
  check();
}
export async function exportFont(
  source: Source,
  format: Extract<Job, { kind: "export" }>["format"],
  chars: string[],
  text: string,
  signal: AbortSignal,
  report: (s: Stage) => void,
): Promise<Product> {
  const result = await work(
    { kind: "export", format, buffer: source.buffer.slice(0), points: chars.map((c) => c.codePointAt(0)!) },
    signal,
    report,
  );
  if (!result.buffer) throw new Error("output");
  report("render");
  const loaded = await load(result.buffer, result.info, signal, "output");
  try {
    await compare(source, loaded, chars, text, signal);
    signal.throwIfAborted();
    return { ...loaded, url: URL.createObjectURL(new Blob([loaded.buffer], { type: "font/" + format })) };
  } catch (e) {
    release(loaded);
    throw e;
  }
}
