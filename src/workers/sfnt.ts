import type { Info } from "../lib/font-model";

// 直接从 sfnt 字节解析，不借用子集引擎返回的字形清单。
// 越界的表、重叠的字符段以及无效的 glyph ID 都不能作为覆盖证据。
export function ensure(ok: unknown, message = "badFont"): asserts ok {
  if (!ok) throw new Error(message);
}
export const maxFont = 48 * 1024 * 1024;
export function tag(view: DataView, i: number) {
  return String.fromCharCode(
    view.getUint8(i),
    view.getUint8(i + 1),
    view.getUint8(i + 2),
    view.getUint8(i + 3),
  );
}
export function directory(buffer: ArrayBuffer) {
  const v = new DataView(buffer);
  ensure(v.getUint32(0) === 0x10000 || ["OTTO", "true"].includes(tag(v, 0)));
  const n = v.getUint16(4),
    tables = new Map<string, DataView>();
  ensure(n > 0 && n < 4096);
  let total = 0;
  for (let i = 12; i < 12 + n * 16; i += 16) {
    const key = tag(v, i),
      off = v.getUint32(i + 8),
      length = v.getUint32(i + 12);
    total += length;
    ensure(
      !tables.has(key) &&
        off >= 12 + n * 16 &&
        off + length <= buffer.byteLength &&
        total <= buffer.byteLength,
    );
    tables.set(key, new DataView(buffer, off, length));
  }
  return tables;
}

function mapping(table: DataView, glyphs: number) {
  const n = table.getUint16(2);
  let best = 0,
    offset = 0;
  for (let i = 4; i < n * 8 + 4; i += 8) {
    const platform = table.getUint16(i),
      encoding = table.getUint16(i + 2),
      sub = table.getUint32(i + 4);
    if (platform !== 0 && !(platform === 3 && (encoding === 1 || encoding === 10))) continue;
    const fmt = table.getUint16(sub);
    if ((fmt === 4 || fmt === 12) && fmt > best) {
      best = fmt;
      offset = sub;
    }
  }
  ensure(best);
  const v = new DataView(
    table.buffer,
    table.byteOffset + offset,
    best === 12 ? table.getUint32(offset + 4) : table.getUint16(offset + 2),
  );
  ensure(offset + v.byteLength <= table.byteLength);
  const ids = new Map<number, number>();
  function add(cp: number, id: number) {
    ensure(id < glyphs);
    if (id !== 0 && !(cp >= 0xd800 && cp <= 0xdfff)) ids.set(cp, id);
  }
  let last = -1;
  if (best === 12) {
    const n = v.getUint32(12);
    ensure(n <= 0x110000);
    for (let i = 16; i < 16 + 12 * n; i += 12) {
      const first = v.getUint32(i),
        end = v.getUint32(i + 4),
        startId = v.getUint32(i + 8);
      ensure(first > last && end >= first && end <= 0x10ffff);
      last = end;
      for (let cp = first; cp <= end; cp++) add(cp, cp - first + startId);
    }
  } else {
    const size = v.getUint16(6);
    ensure(size > 0 && size % 2 === 0);
    for (let i = 14; i < 14 + size; i += 2) {
      const end = v.getUint16(i),
        first = v.getUint16(i + size + 2),
        delta = v.getInt16(i + 2 * size + 2);
      const ptr = i + 3 * size + 2,
        skip = v.getUint16(ptr);
      ensure(first > last && end >= first);
      last = end;
      for (let cp = first; cp <= end && cp < 65535; cp++) {
        const raw = skip ? v.getUint16(ptr + skip + (cp - first) * 2) : cp;
        if (!skip || raw) add(cp, (raw + delta) & 65535);
      }
    }
  }
  ensure(ids.size > 0);
  return ids;
}

export function inspect(buffer: ArrayBuffer) {
  const tables = directory(buffer);
  function get(key: string) {
    const data = tables.get(key);
    ensure(data);
    return data;
  }
  const glyphs = get("maxp").getUint16(4),
    head = get("head"),
    upem = head.getUint16(18);
  const metricCount = get("hhea").getUint16(34),
    metrics = get("hmtx");
  ensure(
    glyphs > 0 &&
      upem >= 16 &&
      upem <= 16384 &&
      metricCount > 0 &&
      metricCount <= glyphs &&
      metrics.byteLength >= metricCount * 4 + (glyphs - metricCount) * 2,
  );
  const outline = tables.has("glyf")
    ? "TrueType"
    : tables.has("CFF ")
      ? "CFF"
      : tables.has("CFF2")
        ? "CFF2"
        : null;
  ensure(outline, "outline");
  const cmap = mapping(get("cmap"), glyphs);
  const axes: string[] = [];
  let weight = String(tables.get("OS/2")?.getUint16(4) || 400);
  const fvar = tables.get("fvar");
  if (fvar) {
    const count = fvar.getUint16(8),
      size = fvar.getUint16(10);
    ensure(count < 256 && size >= 20);
    for (let a = 0; a < count; a++) {
      const i = fvar.getUint16(4) + size * a,
        key = tag(fvar, i),
        min = fvar.getInt32(i + 4) / 65536,
        mid = fvar.getInt32(i + 8) / 65536,
        max = fvar.getInt32(i + 12) / 65536;
      axes.push([key, min, mid, max].join(":"));
      if (key === "wght") weight = min + " " + max;
    }
  }
  const info: Info = { points: Uint32Array.from(cmap.keys()), outline, glyphs, weight, axes };
  function advance(cp: number) {
    const id = cmap.get(cp);
    ensure(id, "lost");
    return metrics.getUint16(4 * Math.min(id, metricCount - 1));
  }
  function contours(cp: number) {
    if (outline !== "TrueType") return;
    const loca = get("loca"),
      id = cmap.get(cp)!;
    const pos = (i: number) => (head.getInt16(50) ? loca.getUint32(i * 4) : loca.getUint16(i * 2) * 2);
    const off = pos(id),
      end = pos(id + 1),
      glyf = get("glyf");
    ensure(off <= end && end <= glyf.byteLength);
    return off === end ? 0 : glyf.getInt16(off);
  }
  return { info, upem, advance, contours, has: (key: string) => tables.has(key) };
}
export function verify(
  source: ReturnType<typeof inspect>,
  output: ReturnType<typeof inspect>,
  points: number[],
) {
  ensure(
    source.upem === output.upem &&
      source.info.outline === output.info.outline &&
      source.info.weight === output.info.weight &&
      source.info.axes.join() === output.info.axes.join(),
    "layout",
  );
  if (source.has("gvar")) ensure(output.has("gvar"), "layout");
  for (const cp of points) {
    ensure(source.advance(cp) === output.advance(cp), "layout");
    ensure(source.contours(cp) === output.contours(cp), "layout");
  }
}
