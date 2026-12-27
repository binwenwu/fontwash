import createModule, { type Codec } from "@woff2-driver";
import { ensure, maxFont } from "./sfnt";

// 只调用 Google WOFF2 编解码器。直连 WASM，避免包装层再次请求与逐字节增长的 JS 数组。
let runtime: Codec | undefined;
async function initialize() {
  try {
    const response = await fetch("/woff2.wasm");
    ensure(response.ok);
    const wasmBinary = new Uint8Array(await response.arrayBuffer());
    await new Promise<void>((resolve, reject) => {
      runtime = createModule({
        wasmBinary,
        onRuntimeInitialized: resolve,
        onAbort: () => reject(new Error("wasm")),
      });
    });
  } catch {
    throw new Error("wasm");
  }
}
export async function convertWoff2(input: ArrayBuffer, action: "woff2Enc" | "woff2Dec") {
  if (!runtime) await initialize();
  ensure(runtime, "wasm");
  const vector = runtime[action](new Uint8Array(input), input.byteLength);
  try {
    const size = vector.size();
    ensure(size > 0);
    ensure(size <= maxFont, "large");
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i++) bytes[i] = vector.get(i);
    return bytes.buffer;
  } finally {
    vector.delete();
  }
}
