import { ensure } from "./sfnt";

type HB = { memory: WebAssembly.Memory } & Record<string, (...args: number[]) => number>;

// 每个生成任务独占一个 WASM 实例。输入用只读 blob 引用，结果在释放 Worker 前拷贝出来。
export async function subset(bytes: ArrayBuffer, points: number[]) {
  let hb: HB;
  try {
    const response = await fetch("/hb-subset-1.6.4.wasm");
    ensure(response.ok);
    const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), {});
    hb = instance.exports as HB;
    hb._initialize();
  } catch {
    throw new Error("wasm");
  }
  const ptr = hb.malloc(bytes.byteLength);
  ensure(ptr, "large");
  new Uint8Array(hb.memory.buffer, ptr, bytes.byteLength).set(new Uint8Array(bytes));
  const blob = hb.hb_blob_create(ptr, bytes.byteLength, 1, 0, 0);
  const face = hb.hb_face_create(blob, 0);
  const input = hb.hb_subset_input_create_or_fail();
  ensure(face && input, "failed");
  const unicodes = hb.hb_subset_input_unicode_set(input);
  for (const cp of points) hb.hb_set_add(unicodes, cp);
  // hb-subset.h：保留所有名称 ID、语言、布局特性与脚本，包含版权信息、连字与定位。
  for (const kind of [4, 5, 6, 7]) {
    const set = hb.hb_subset_input_set(input, kind);
    hb.hb_set_clear(set);
    hb.hb_set_invert(set);
  }
  hb.hb_subset_input_set_flags(input, hb.hb_subset_input_get_flags(input) | 0x40);
  const result = hb.hb_subset_or_fail(face, input);
  ensure(result, "failed");
  const out = hb.hb_face_reference_blob(result);
  const length = hb.hb_blob_get_length(out),
    offset = hb.hb_blob_get_data(out, 0);
  ensure(offset && length, "failed");
  const data = new Uint8Array(hb.memory.buffer, offset, length).slice();
  hb.hb_blob_destroy(out);
  hb.hb_face_destroy(result);
  hb.hb_subset_input_destroy(input);
  hb.hb_face_destroy(face);
  hb.hb_blob_destroy(blob);
  hb.free(ptr);
  return data.buffer;
}
