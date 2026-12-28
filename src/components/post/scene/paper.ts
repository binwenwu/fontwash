import * as T from "three";
import { mesh, group, plate, rounded, drum, label, texture, random, type Kit } from "./parts";

export type Letter = {
  text: string;
  family: string;
  from: number;
  to: number;
  focus: boolean;
  missing: string[];
  en: boolean;
};
export type Slip = {
  name: string;
  size: string;
  printed: boolean;
  en: boolean;
  missing: number;
  elapsed: number;
};
function speckle(c: CanvasRenderingContext2D, w: number, h: number) {
  const rand = random(641);
  const img = c.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const noise = (rand() - 0.5) * 23;
    for (let j = 0; j < 3; j++) img.data[i + j] += noise;
  }
  c.putImageData(img, 0, 0);
}
function paper(k: Kit, map: T.Texture) {
  return new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: 0.815,
    bumpMap: k.grain,
    bumpScale: 0.005,
    alphaTest: 0.45,
  });
}

export function stationery(root: T.Group, k: Kit) {
  const width = 1600,
    height = 606;
  const map = texture(width, height);
  const c = map.image.getContext("2d") as CanvasRenderingContext2D;
  const sheet = texture(width, height, (b) => airmail(b, width, height));
  const geometry = new T.PlaneGeometry(7.376, 2.713, 42, 32);
  const pos = geometry.attributes.position,
    uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const t = uv.getY(i),
      x = pos.getX(i);
    pos.setXYZ(
      i,
      x,
      3.01 + 2.409 * t + (0.103 * t * t * Math.abs(x) ** 2) / 12,
      -1.882 - 0.85 * t * t + 0.033 * x * x * t,
    );
  }
  geometry.computeVertexNormals();
  const page = mesh(root, geometry, paper(k, map));
  page.userData.action = "edit";
  type Row = { s: string; start: number; x: number; y: number; width: number };
  let lines: Row[] = [],
    size = 210,
    drawnFont = "";
  const paint = (letter: Letter, mobile: boolean, receipt: boolean) => {
    c.clearRect(0, 0, width, height);
    c.drawImage(sheet.image, 0, 0);
    const { text, family, focus, from, to, missing } = letter;
    // 纸面只排版光标附近。文件处理与全文编辑始终使用完整字符串。
    let first = Math.max(0, (focus ? to : text.length) - 768);
    if (first && /[\uDC00-\uDFFF]/.test(text[first])) first--;
    const sample = text.slice(first, first + 1536) || (letter.en ? "Write here" : "点这里写信");
    const paras = sample.split("\n");
    size = receipt
      ? mobile
        ? 91
        : 88
      : mobile
        ? paras.length <= 2
          ? 134
          : 88
        : paras.length <= 2
          ? 97
          : 76;
    c.font = drawnFont = size + "px " + family + ", PingFang SC, sans-serif";
    let rows: Row[] = [],
      start = first;
    const add = (s: string) => {
      const length = c.measureText(s).width;
      rows.push({ s, start, x: mobile ? 132 : 117, y: 0, width: length });
      start += s.length;
    };
    for (const p of paras) {
      let chunk = "",
        len = 0;
      for (const ch of p) {
        const w = c.measureText(ch).width;
        if (len + w > (receipt ? 605 : 1192)) {
          add(chunk);
          chunk = "";
          len = 0;
        }
        chunk += ch;
        len += w;
      }
      add(chunk);
      start += 1;
    }
    const active = rows.findIndex((row) => row.start + row.s.length >= to);
    const max = receipt ? 2 : size > 117 ? 2 : size > 80 ? 3 : 4;
    const offset = Math.max(0, (focus ? active : rows.length - 1) - max + 1);
    rows = rows.slice(offset, offset + max);
    lines = rows;
    c.textBaseline = "alphabetic";
    const step = Math.min(386 / rows.length, size * 1.155);
    rows.forEach((r, i) => {
      const y = (r.y = (mobile ? (receipt ? 217 : 248) : 202) + i * step);
      const left = (n: number) => r.x + c.measureText(r.s.slice(0, Math.max(0, n - r.start))).width;
      if (focus && text && from !== to && from <= r.start + r.s.length && to >= r.start) {
        c.fillStyle = "#80acde91";
        c.fillRect(left(from), y - size * 0.853, left(to) - left(from), size * 0.957);
      }
      c.fillStyle = text ? "#171419" : "#8b7369";
      c.fillText(r.s, r.x, y);
      if (!text) {
        c.strokeStyle = c.fillStyle;
        c.lineWidth = size * 0.004;
        c.strokeText(r.s, r.x, y);
      }
      if ((focus || (!receipt && text)) && from === to && i === active - offset) {
        c.fillStyle = "#d24420";
        c.fillRect(left(to) + 4, y - size * 0.791, 9, size * 0.93);
      }
      if (missing.length) {
        const set = new Set(missing);
        let x = r.x;
        for (const ch of r.s) {
          const w = c.measureText(ch).width;
          if (set.has(ch)) {
            c.fillStyle = "#c34224";
            c.fillRect(x, y + size * 0.108, w, 0.039 * size);
          }
          x += w;
        }
      }
    });
    if (first || offset || lines.at(-1)!.start + lines.at(-1)!.s.length < text.length) {
      c.fillStyle = "#917976";
      c.font = "bold 32px monospace";
      c.fillText("…", 97, 492);
    }
    map.needsUpdate = true;
  };
  function caret(uv: T.Vector2) {
    c.font = drawnFont;
    const x = uv.x * width,
      y = (1 - uv.y) * height + size * 0.345;
    const row = lines.reduce((r, a) => (Math.abs(a.y - y) < Math.abs(r.y - y) ? a : r));
    let cur = row.x,
      n = row.start;
    for (const ch of row.s) {
      const w = c.measureText(ch).width;
      if (cur + w * 0.5 > x) break;
      cur += w;
      n += ch.length;
    }
    return n;
  }
  return { page, paint, caret };
}

export function airmail(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = "#ffefda";
  c.fillRect(0, 0, w, h);
  c.save();
  const band = (n: number) => {
    for (let i = 0; i < n / 97; i++) {
      c.fillStyle = i % 2 ? "#264665" : "#b82b1c";
      c.beginPath();
      c.moveTo(i * 97 + 32, 3);
      c.lineTo(i * 97 + 81, 3);
      c.lineTo(i * 97 + 62, 24);
      c.lineTo(i * 97 + 13, 24);
      c.fill();
    }
  };
  band(w);
  c.translate(w, 0);
  c.rotate(Math.PI / 2);
  band(h);
  c.translate(h, 0);
  c.rotate(Math.PI / 2);
  band(w);
  c.translate(w, 0);
  c.rotate(Math.PI / 2);
  band(h);
  c.restore();
  c.save();
  c.translate(w - 314, 116);
  c.strokeStyle = "#173d6c";
  c.fillStyle = "#173d6c";
  c.lineWidth = 3.3;
  c.beginPath();
  c.arc(0, 0, 70, 0, Math.PI * 2);
  c.stroke();
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.moveTo(72, i * 17);
    c.bezierCurveTo(112, 23 + i * 17, 150, -27 + i * 17, 213, i * 17);
    c.stroke();
  }
  c.stroke(
    new Path2D(
      "M-9 39 L-4 -14 H11 L18 39 M-9 -16 H15 V-23 H-9 Z M-5 -23 V-37 H11 V-23 M-8 -37 L3 -48 L14 -37 Z M3 -49 V-57 M-56 31 Q-30 23 -8 26 M-50 36 L-34 34 L-21 37 L-7 34 L4 38 L14 33 L38 39 L48 34 M-38 46 L-20 42 L0 47 L23 44 L43 47 M-49 12 L-41 8 L-34 12 L-28 7 M24 12 L37 3 L48 7 L61 0 M-1 -3 L6 -3 M1 14 L7 14",
    ),
  );
  c.restore();
  speckle(c, w, h);
}

export function proof(root: T.Group, k: Kit) {
  const receipt = group(root, 1.883, 4.074, -1.561, -0.236);
  const map = texture(720, 409);
  const page = mesh(receipt, new T.PlaneGeometry(3.208, 1.819), paper(k, map));
  page.userData.action = "ticket";
  const css = group(receipt, 1.058, -0.595, 0.024);
  css.userData.action = "css";
  plate(css, k.blue, rounded(0.699, 0.361, 0.063), 0.041, 0.022);
  label(css, "CSS", "#fff0da", 0, 0, 0.071, 0.536, 0.276);
  const stamp = group(receipt, 0.81, 0.53, 0.042);
  drum(stamp, k.black, 0, 0, 0.008, 0.478, 0.124, "z");
  drum(stamp, k.brushed, 0, 0, 0.096, 0.471, 0.078, "z");
  drum(stamp, k.gold, 0, 0, 0.14, 0.287, 0.11, "z");
  drum(stamp, k.inner, 0, 0, 0.42, 0.113, 0.637, "z", 32, 0.243);
  drum(stamp, k.inner, 0, 0, 0.981, 0.297, 0.54, "z", 32, 0.117);
  drum(stamp, k.brushed, 0, 0, 1.261, 0.265, 0.041, "z");
  label(stamp, "邮", "#fff4ef", 0, 0, 1.285, 0.335, 0.364);
  stamp.userData.action = "ticket";
  receipt.visible = false;
  function draw(data: Slip, stamped: boolean) {
    const c = map.image.getContext("2d") as CanvasRenderingContext2D;
    c.fillStyle = "#fff0d1";
    c.fillRect(0, 0, 720, 409);
    c.strokeStyle = "#bb4432";
    c.lineWidth = 4;
    c.strokeRect(12, 12, 696, 385);
    c.fillStyle = "#2c2521";
    c.font = "bold 56px Georgia, PingFang SC";
    c.fillText(data.en ? "Receipt" : "邮寄回执", 42, 85);
    c.font = "bold 63px monospace";
    c.fillText(data.name, 40, 172, 416);
    c.font = "bold 52px monospace";
    c.fillText(data.size, 40, 235, 298);
    if (data.missing) {
      c.font = "bold 32px sans-serif";
      c.fillStyle = "#af2c10";
      c.fillText(data.en ? data.missing + " missing" : "排除 " + data.missing + " 个缺字", 347, 228, 302);
    }
    if (!data.missing) {
      c.font = "bold 38px monospace";
      c.fillText(data.elapsed + " ms", 365, 232, 268);
    }
    c.setLineDash([7, 7]);
    c.beginPath();
    c.moveTo(40, 265);
    c.lineTo(680, 265);
    c.stroke();
    c.setLineDash([]);
    c.font = "bold 56px sans-serif";
    c.fillStyle = "#1e3843";
    c.fillText(data.en ? "Download ↓" : "取件下载 ↓", 44, 354, 423);
    if (stamped) {
      c.save();
      c.translate(559, 99);
      c.rotate(-0.225);
      c.lineWidth = 5;
      c.strokeStyle = c.fillStyle = "#c12f24";
      c.beginPath();
      c.arc(0, 0, 84, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, 73, 0, Math.PI * 2);
      c.stroke();
      c.font = "900 40px sans-serif";
      c.fillText(data.en ? "Ready" : "已压缩", -60, 14, 121);
      c.restore();
    }
    map.needsUpdate = true;
  }
  return { receipt, stamp, draw };
}
