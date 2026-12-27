import { convertWoff2 } from "./woff2";
import { deflate, Inflate } from "pako";
import type { Format } from "../lib/font-model";
import { ensure, directory, maxFont, tag } from "./sfnt";

const aligned = (n: number) => (n + 3) & ~3;
function compressedData(src: Uint8Array, size: number) {
  const out = new Uint8Array(size);
  let offset = 0;
  const inflater = new Inflate();
  inflater.onData = (chunk) => {
    ensure(chunk instanceof Uint8Array && chunk.length <= size - offset);
    out.set(chunk, offset);
    offset += chunk.length;
  };
  inflater.push(src, true);
  ensure(!inflater.err && offset === size);
  return out;
}

// WOFF 1 只按表做 zlib 包装，无论轮廓是 CFF 还是 glyf 都不改写其内容。
function unpack(buffer: ArrayBuffer) {
  const v = new DataView(buffer),
    n = v.getUint16(12),
    out = new DataView(new ArrayBuffer(v.getUint32(16)));
  ensure(n > 0 && n < 4096 && 44 + 20 * n <= buffer.byteLength);
  out.setUint32(0, v.getUint32(4));
  out.setUint16(4, n);
  const power = Math.floor(Math.log2(n)),
    span = 16 * 2 ** power;
  out.setUint16(6, span);
  out.setUint16(8, power);
  out.setUint16(10, 16 * n - span);
  let next = 12 + n * 16;
  for (let i = 0; i < n; i++) {
    const p = 44 + 20 * i,
      q = 12 + 16 * i,
      srcOffset = v.getUint32(p + 4),
      length = v.getUint32(p + 8),
      original = v.getUint32(p + 12);
    ensure(srcOffset >= 44 + 20 * n && length <= original && original <= out.byteLength - next);
    out.setUint32(q, v.getUint32(p));
    out.setUint32(q + 4, v.getUint32(p + 16));
    out.setUint32(q + 8, next);
    out.setUint32(q + 12, original);
    const data = new Uint8Array(buffer, srcOffset, length);
    new Uint8Array(out.buffer, next, original).set(
      original === length ? data : compressedData(data, original),
    );
    next += aligned(original);
  }
  ensure(next === out.byteLength);
  return out.buffer;
}
function pack(buffer: ArrayBuffer) {
  const v = new DataView(buffer),
    tables = directory(buffer);
  let next = 44 + 20 * tables.size,
    full = 12 + 16 * tables.size;
  const parts = [...tables.values()].map((t) => {
    const raw = new Uint8Array(buffer, t.byteOffset, t.byteLength),
      small = deflate(raw);
    full += aligned(raw.length);
    const part = small.length < raw.length ? small : raw;
    next += aligned(part.length);
    return part;
  });
  const out = new DataView(new ArrayBuffer(next));
  out.setUint32(0, 0x774f4646);
  out.setUint32(4, v.getUint32(0));
  out.setUint32(8, next);
  out.setUint16(12, tables.size);
  out.setUint32(16, full);
  out.setUint16(20, 1);
  next = 44 + 20 * tables.size;
  parts.forEach((bytes, i) => {
    const p = 44 + 20 * i,
      q = 12 + 16 * i;
    out.setUint32(p, v.getUint32(q));
    out.setUint32(p + 4, next);
    out.setUint32(p + 8, bytes.length);
    out.setUint32(p + 12, v.getUint32(q + 12));
    out.setUint32(p + 16, v.getUint32(q + 4));
    new Uint8Array(out.buffer, next, bytes.length).set(bytes);
    next += aligned(bytes.length);
  });
  return out.buffer;
}

export async function decode(buffer: ArrayBuffer) {
  ensure(buffer.byteLength <= maxFont, "large");
  const v = new DataView(buffer),
    signature = tag(v, 0);
  if (signature !== "wOFF" && signature !== "wOF2") return buffer;
  ensure(v.getUint32(8) === v.byteLength && v.getUint32(16) > 0);
  ensure(v.getUint32(16) <= maxFont, "large");
  if (signature === "wOFF") return unpack(buffer);
  return convertWoff2(buffer, "woff2Dec");
}
export async function encode(buffer: ArrayBuffer, format: Format) {
  if (format === "woff") return pack(buffer);
  if (format === "ttf") return buffer;
  return convertWoff2(buffer, "woff2Enc");
}
