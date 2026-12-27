type Stop = string | [number, string];
type Paint = string | CanvasGradient | null;
type Block = {
  img: HTMLCanvasElement;
  letter: string;
  face: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  w: number;
  size: number;
  radius: number;
  home: number[];
};
// 每个滚筒独享绘图状态。组件卸载时停止帧回调和媒体监听。
export function mountDrum(drum: HTMLCanvasElement, duck: HTMLButtonElement, cloth: HTMLCanvasElement) {
  const ctx = drum.getContext("2d")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)"),
    mobile = matchMedia("(width < 590px)");
  let raf: number,
    busy = false,
    face = "sans-serif",
    started = 0;
  const TAU = Math.PI * 2,
    { PI, cos, sin, round, min, max, hypot } = Math;
  let seed = 242787;
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const clamp = (v: number, low: number, high: number) => max(low, min(high, v)),
    smooth = (x: number) => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));
  function buffer(w = 540, h = w, d = 2) {
    const c = document.createElement("canvas");
    c.width = round(w * d);
    c.height = round(h * d);
    const q = c.getContext("2d")!;
    q.scale(d, d);
    return q;
  }
  function mix(g: CanvasGradient, stops: Stop[]) {
    stops.forEach((s, i) =>
      typeof s === "string" ? g.addColorStop(i / (stops.length - 1), s) : g.addColorStop(...s),
    );
    return g;
  }
  function grad(
    q: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    ...stops: Stop[]
  ) {
    return mix(q.createLinearGradient(x1, y1, x2, y2), stops);
  }
  function radial(q: CanvasRenderingContext2D, x: number, y: number, r: number, ...stops: Stop[]) {
    return mix(q.createRadialGradient(x, y, 0, x, y, r), stops);
  }
  function oval(
    q: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    h: number,
    fill: Paint,
    stroke?: Paint,
    w = 1,
    a = 0,
  ) {
    q.beginPath();
    q.ellipse(x, y, r, h, a, 0, TAU);
    if (fill) {
      q.fillStyle = fill;
      q.fill();
    }
    if (stroke) {
      q.strokeStyle = stroke;
      q.lineWidth = w;
      q.stroke();
    }
  }
  function path(q: CanvasRenderingContext2D, d: string, fill: Paint, stroke?: Paint, w = 1) {
    let p = new Path2D(d);
    if (fill) {
      q.fillStyle = fill;
      q.fill(p);
    }
    if (stroke) {
      q.strokeStyle = stroke;
      q.lineWidth = w;
      q.stroke(p);
    }
  }
  function grain(q: CanvasRenderingContext2D, strength: number) {
    const { width: w, height: h } = q.canvas,
      bits = q.getImageData(0, 0, w, h),
      v = bits.data;
    for (let i = 0; i < v.length; i += 4) {
      if (v[i + 3]) {
        let n = (rnd() - 0.5) * strength;
        v[i] += n;
        v[i + 1] += n;
        v[i + 2] += n;
      }
    }
    q.putImageData(bits, 0, 0);
  }
  function texture() {
    cloth.width = mobile.matches ? 900 : 2048;
    cloth.height = mobile.matches ? 1800 : 1280;
    const q = cloth.getContext("2d", { willReadFrequently: true })!;
    q.fillStyle = "#808080";
    q.fillRect(0, 0, cloth.width, cloth.height);
    grain(q, 205);
  }
  // 内筒的拉丝金属、多圈冲孔和弧形水纹保留为静态图层，转动时只重新合成。
  function makeTub() {
    const q = buffer();
    q.translate(270, 270);
    oval(
      q,
      0,
      0,
      272,
      272,
      radial(
        q,
        0,
        0,
        274,
        "#41404b",
        "#141927",
        "#46404b",
        "#242834",
        "#383843",
        "#181b2b",
        "#736f76",
        "#181a24",
        "#515264",
        "#080f22",
      ),
    );
    for (let i = 0; i < 490; i++) {
      let r = 20 + rnd() * 248,
        a = rnd() * TAU;
      q.beginPath();
      q.arc(0, 0, r, a, a + 0.4 + rnd() * 1.6);
      q.lineWidth = 0.25 + rnd() * 2.6;
      q.strokeStyle = i % 2 ? "#ecdcde0c" : "#0507201a";
      q.stroke();
    }
    for (let j = 0; j < 6; j++) {
      let r = 74 + j * 28,
        n = 16 + j * 5;
      for (let i = 0; i < n; i++) {
        q.save();
        q.rotate(((i + j * 0.33) / n) * TAU);
        oval(q, 0, -r + 1.7, 6, 5, "#d2d5df2e");
        oval(q, 0, -r, 7.4, 6.5, radial(q, 0, -r, 7, "#0d1019", "#171b26", "#15131c20"));
        q.restore();
      }
    }
    for (let i = 0; i < 4; i++) {
      q.rotate(PI / 2);
      q.fillStyle = radial(q, 134, -36, 185, "#62d5da4b", "#07647938", "#03243700");
      q.fillRect(-54, -224, 375, 375);
    }
    for (let i = 0; i < 1550; i++) {
      let a = rnd() * TAU,
        r = 32 + rnd() * 203,
        l = 0.06 + rnd() * 0.85;
      q.beginPath();
      q.moveTo(cos(a) * r, sin(a) * r);
      for (let k = 0; k < 14; k++) {
        let d = (k * l) / 13,
          R = r + d * (16 + 5 * sin(a * 3));
        q.lineTo(cos(a + d) * R, sin(a + d) * R);
      }
      q.lineWidth = rnd() ** 2 * 5 + 0.1;
      q.strokeStyle =
        i % 5 === 0 ? "#020a1b25" : "rgba(121,234,255," + (0.018 + 0.062 * max(0, sin(a * 2 + 1)) ** 4) + ")";
      q.stroke();
    }
    oval(q, 0, 0, 268, 268, radial(q, 0, 0, 267, "#120e1944", "#0613272c", "#0c0b1a00", "#19122060"));
    grain(q, 13);
    return q.canvas;
  }
  function bead(q: CanvasRenderingContext2D, x: number, y: number, r: number, a = 1) {
    q.save();
    q.globalAlpha *= a;
    oval(
      q,
      x,
      y,
      r,
      r * 1.03,
      radial(q, x - r * 0.25, y - r * 0.3, 1.43 * r, "#b4f0ff11", "#50adc929", "#c8ffff36", "#faffffda"),
      "#cdf6ffbe",
      max(0.45, r * 0.08),
    );
    oval(q, x - r * 0.36, y - r * 0.53, r * 0.32, r * 0.15, "#ffffffee", null, 0, -0.6);
    oval(q, x + r * 0.46, y + r * 0.64, r * 0.21, r * 0.09, "#ffffffbb", null, 0, -0.7);
    q.restore();
  }
  function makeWindow() {
    const q = buffer();
    q.translate(270, 270);
    oval(
      q,
      0,
      0,
      270,
      270,
      radial(
        q,
        0,
        0,
        270,
        [0, "#eaddff00"],
        [0.72, "#10002200"],
        [0.82, "#f5d8fa12"],
        [0.92, "#36466816"],
        [0.95, "#f6eee642"],
        [0.975, "#beaebe3d"],
        [1, "#c3d2edc9"],
      ),
    );
    for (let j = 0; j < 3; j++) {
      q.save();
      q.rotate([0.54, -1.15, 1.36][j]);
      q.scale(1, 0.33);
      oval(q, 0, -687, 142, 119, radial(q, 0, -687, 142, "#ffffffaa", "#dfdef954", "#ecf9ff00"));
      oval(q, 0, -687, 70, 50, radial(q, 0, -687, 64, "#fffefa9e", "#fffef800"));
      q.restore();
    }
    for (let i = 0; i < 95; i++) {
      const a = rnd() * TAU,
        r = 234 + rnd() * 34;
      q.beginPath();
      q.arc(0, 0, r, a, a + 0.03 + rnd() * 0.37);
      q.strokeStyle = i % 3 ? "#e8eeff29" : "#f3f4ff5e";
      q.lineWidth = 0.15 + 1.2 * rnd();
      q.stroke();
    }
    for (let i = 0; i < 120; i++) {
      let a = rnd() * TAU,
        r = 247 - rnd() ** 3 * 173;
      bead(q, r * cos(a), r * sin(a), 0.45 + rnd() ** 4 * 5.8, 0.4 + rnd() * 0.6);
    }
    q.translate(-270, -270);
    grain(q, 7);
    return q.canvas;
  }
  const tub = makeTub(),
    glass = makeWindow();
  // 在两个波峰之间绘制小鸭，喙和翅膀各有局部高光与阴影。
  function makeDuck(open: boolean) {
    const q = buffer(164, 160, 2.5);
    q.translate(9, 13);
    q.lineJoin = "round";
    path(
      q,
      "M7 65Q10 53 17 60C28 72 44 73 63 69Q100 59 114 99C136 142 47 147 20 121Q-4 102 7 65",
      radial(q, 48, 75, 73, "#fff274", "#ffcf02", "#ec9c00", "#b36400"),
      "#b67603",
      1.4,
    );
    path(q, "M9 81Q8 58 15 63Q27 75 43 74Q22 76 15 69Q12 73 9 81", "#fffaac");
    oval(q, 83, 53, 39, 38, radial(q, 73, 33, 58, "#ffed45", "#ffda00", "#ffc400", "#ef9a00"));
    path(q, "M51 49Q59 21 91 19Q57 16 51 49", "#fffec1");
    oval(q, 63, 33, 7, 3, "#ffffc7a1", null, 0, -0.52);
    path(q, "M44 94Q18 76 26 102Q33 118 67 117Q88 116 79 99Z", "#c98700aa");
    path(
      q,
      "M68 91Q50 87 38 85Q27 82 29 91Q21 100 38 106Q66 120 78 106Q84 97 68 91",
      grad(q, 40, 85, 40, 111, "#fff04d", "#ffc80b", "#efa500"),
    );
    path(q, "M36 89Q57 89 69 96L47 91Z", "#ffffc6");
    oval(q, 85, 43, 7.2, 7.9, radial(q, 82, 40, 10, "#63462e", "#120e17", "#24161b"), "#e7a70f", 0.8);
    oval(q, 82.8, 39.8, 2.3, 2.2, "white");
    oval(q, 87.8, 46.6, 1, 0.8, "#fff8cb");
    oval(q, 84, 59, 12, 7, radial(q, 84, 59, 11, "#ff780083", "#ff990000"));
    q.save();
    q.translate(99, 58);
    q.rotate(open ? 0.23 : 0);
    path(
      q,
      "M-4 2Q-5 11 13 17Q33 21 31 11L21 3Z",
      grad(q, 0, 0, 0, 19, "#b93200", "#e45500", "#ff9a0d"),
      "#963500",
    );
    path(q, "M-3 1Q8 12 24 10L33 -6Z", "#671804");
    q.restore();
    path(
      q,
      open
        ? "M97 54Q107 49 115 36Q125 27 135 32Q150 42 118 53Q104 61 97 54"
        : "M96 56Q103 54 115 43Q127 34 136 40Q148 51 115 56Q103 64 96 56",
      grad(q, 110, 38, 115, 59, "#ffae00", "#ff6900", "#f34b00"),
      "#ca4804",
      1,
    );
    path(q, open ? "M104 51Q126 24 133 37Q125 31 104 51" : "M104 53Q125 33 133 43Q126 39 104 53", "#fffbb4");
    for (let i = 0; i < 22; i++) bead(q, 15 + rnd() * 60, 76 + rnd() * 32, rnd() * 1.9, 0.59);
    grain(q, 10);
    return q.canvas;
  }
  function makeSock() {
    const q = buffer(135);
    q.translate(10, 2);
    path(
      q,
      "M65 3L113 14L95 89Q92 111 68 116L23 125Q4 128 2 106Q-1 90 23 84L47 77Z",
      grad(q, 20, 0, 100, 120, "#e9bca3", "#fff8e4", "#fff6e5", "#d49b72"),
      "#c89576",
      2,
    );
    path(q, "M62 16L110 27M59 29L107 40", null, "#1242c9", 8);
    path(q, "M6 96Q20 98 22 124M97 82Q75 81 80 111", null, "#ddaa88", 2);
    grain(q, 47);
    return q.canvas;
  }
  const ducky = [makeDuck(false), makeDuck(true)],
    mate = makeSock();
  const bubble = buffer(38);
  bead(bubble, 19, 19, 17);
  let chars: Block[] = [],
    spin = 0,
    angle = 0,
    elapsed = 0,
    quack = 0,
    jolt = 0,
    found = 0,
    foam: { x: number; dy: number; r: number; s: number; t: number }[] = [],
    drops: { x: number; y: number; vx: number; vy: number; r: number; life: number }[] = [],
    air: { x: number; y: number; r: number; s: number }[] = [],
    tumble = 0;
  function glyph(letter: string) {
    const q = buffer(190);
    q.translate(95, 95);
    q.font = "145px " + face;
    q.lineJoin = "round";
    q.textAlign = "center";
    q.textBaseline = "middle";
    let metrics = q.measureText(letter),
      h = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
      w = metrics.actualBoundingBoxRight + metrics.actualBoundingBoxLeft;
    let k = min(1.35, 142 / max(h, w, 1));
    q.scale(k, k);
    q.translate(
      (metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) * 0.5,
      (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) * 0.5,
    );
    function print(dx: number, dy: number, style: string | CanvasGradient, line: number) {
      q.fillStyle = style;
      q.strokeStyle = style;
      q.lineWidth = line / k;
      q.strokeText(letter, dx / k, dy / k);
      q.fillText(letter, dx / k, dy / k);
    }
    q.shadowColor = "#0d06118c";
    q.shadowOffsetY = 18;
    q.shadowBlur = 18;
    print(-2, 5, "#523d2b", 9);
    q.shadowColor = "transparent";
    print(-3, 7, "#8c6946", 7);
    print(-2, 4, grad(q, 0, -65, 0, 60, "#e3b882", "#aa7c4c", "#ba9666"), 7);
    print(0, -1, grad(q, -40, -50, 25, 65, "#fffbe8", "#fff4d5", "#d8ac79"), 6);
    print(0, 0, grad(q, 10, -67, -12, 66, "#ffefda", "#efd4b5", "#ffebcf", "#e4bd91"), 2);
    grain(q, 18);
    return q.canvas;
  }
  const homes = [
    [163, 176, -0.16, 168],
    [329, 129, 0.3, 141],
    [425, 236, 0.36, 121],
    [187, 312, 0.28, 124],
    [411, 361, 0.27, 122],
  ];
  function loadLetters(unique: string[]) {
    let list = unique.filter((c) => !/\s/u.test(c)),
      hero = ["风", "T", "y", "2", "6"];
    const sample = unique.join("") === "风吹过山谷，Type 206。";
    if (sample) list = hero;
    else if (list.length > 5)
      list = [
        list[0],
        list[1],
        list[Math.floor(list.length / 2)],
        list[list.length - 2],
        list[list.length - 1],
      ];
    chars = list.map((c, i) => {
      let [x, y, r, size] = homes[i];
      if (list.length === 1) {
        x = 255;
        y = 210;
        size = 205;
      }
      const prior = chars.find((item) => item.letter === c && item.face === face);
      return {
        img: prior?.img || glyph(c),
        letter: c,
        face,
        x,
        y,
        vx: 0,
        vy: 0,
        rot: r,
        w: 0,
        size,
        radius: size * 0.43,
        home: [x, y, r],
      };
    });
  }
  // 水面是两条独立的时变曲线，左右受筒壁牵引，泡沫沿各自的波峰移动。
  for (let i = 0; i < 635; i++)
    foam.push({
      x: rnd() * 540,
      dy: (rnd() - 0.24) ** 3 * 158 - 4,
      r: 1 + 12 * rnd() ** 4,
      s: rnd() * TAU,
      t: rnd(),
    });
  for (let i = 0; i < 36; i++)
    air.push({ x: rnd() * 496 + 22, y: rnd() * 490, r: rnd() ** 3 * 10 + 1, s: rnd() * TAU });
  function surface(x: number, t: number, energy: number, front = true) {
    const a = (x - 270) / 262;
    return (
      433 -
      103 * a ** 2 +
      11 * a +
      7 * sin(x * 0.034 + t * 1.9) +
      3.8 * sin(x * 0.067 - t * 2.7) +
      3 * sin(x * 0.097 + t * 1.1) +
      energy * (26 * sin(4 * a + t * 5.7) - 25 + 16 * sin(9 * a - t * 4) + 15 * a) -
      (!front ? 26 + 8 * sin(x * 0.026 - t * 1.8) : 0)
    );
  }
  function spray(x: number, y: number, n: number, v: number) {
    if (reduced.matches) return;
    for (let i = 0; i < n && drops.length < 95; i++) {
      drops.push({
        x,
        y,
        vx: (rnd() - 0.5) * v,
        vy: -rnd() * v * 0.93 - v * 0.1,
        r: 1.5 + 7 * rnd() ** 2,
        life: 0.52 + rnd() * 0.7,
      });
    }
  }
  function water(t: number, energy: number, front: boolean) {
    const q = ctx;
    q.save();
    const f = (x: number) => surface(x, t, energy, front);
    q.beginPath();
    q.moveTo(-4, 550);
    for (let x = -4; x <= 548; x += 3) q.lineTo(x, f(x) + sin(x * 2.9 + t * 3) * 1.5);
    q.lineTo(548, 550);
    q.closePath();
    q.fillStyle = front
      ? grad(q, 0, 345, 0, 542, "#a1f8f9e3", "#42d3dad4", "#0293a7ed", "#086377", "#00b6b6")
      : grad(q, 0, 295, 0, 506, "#99eff395", "#1ba5b79b", "#07586bd9");
    q.fill();
    q.lineWidth = front ? 5 : 3;
    q.strokeStyle = "#d8ffff93";
    q.stroke();
    q.save();
    q.clip();
    for (let i = 0; i < 9; i++) {
      q.beginPath();
      for (let x = 0; x < 550; x += 5)
        q.lineTo(x, f(x) + i * 12 + 8 * sin(x * 0.048 + i + t * 2.2) + 9 * cos(0.017 * x + i * 3 - t));
      q.lineWidth = 2 + 5 * (i % 2);
      q.strokeStyle = i % 3 ? "#80fff52a" : "#f4ffff58";
      q.stroke();
    }
    for (let i = 0; i < 31; i++) {
      const b = air[i],
        x = (b.x + t * (4 + 9 * b.r)) % 542,
        y = f(x) + (b.y % 93);
      q.drawImage(bubble.canvas, x - b.r, y - b.r, b.r * 2, b.r * 2);
    }
    q.restore();
    for (let i = front ? 0 : 440; i < (front ? 440 : foam.length); i++) {
      const b = foam[i],
        x = (b.x + 8 * sin(t * 2 + b.s) + t * 7) % 540,
        y = f(x) + b.dy + 4 * sin(b.s + t * 3),
        r = b.r;
      if (b.t < 0.56) {
        q.globalAlpha = 0.42 + b.t * 0.6;
        oval(q, x, y, r * 1.05, r, "#edffff");
      } else {
        q.globalAlpha = 0.98;
        q.drawImage(bubble.canvas, x - r, y - r, r * 2, r * 2);
      }
    }
    q.restore();
  }
  function fountain(t: number, e: number) {
    let q = ctx,
      x = 43 + 6 * sin(t * 1.3),
      y = surface(x, t, e);
    q.save();
    q.translate(x, y);
    q.rotate(0.13 * sin(t * 2));
    q.scale(0.94 + 0.13 * sin(t * 1.5), 0.83 + e * 0.45 + 0.08 * sin(t * 2));
    path(
      q,
      "M-18 24Q-49 -22 -15 -55Q17 -76 8 -105C29 -110 5 -65 31 -77Q56 -81 41 -62C6 -75 -6 -36 5 -23Q11 -7 56 25Z",
      grad(q, 0, -106, 0, 24, "#cdffffd8", "#64d4ed93", "#80dde380", "#54e7ef26"),
      "#ddffffa1",
      2.5,
    );
    path(q, "M-19 -8Q-32 -54 -2 -60Q17 -73 14 -91M-11 -40Q-17 -11 16 -4", null, "#eeffffad", 3);
    for (let i = 0; i < 42; i++) {
      let x = 18 * cos(i) - 12 + 29 * sin(i * 0.11),
        y = sin(i * 8.1) * 48 - 44 + 6 * sin(i + t);
      bead(q, x, y, 1 + 3.2 * (1 + sin(i * 1.7)), 0.7);
    }
    q.restore();
  }
  function draw(t: number, e: number) {
    const q = ctx;
    q.setTransform(drum.width / 540, 0, 0, drum.height / 540, 0, 0);
    q.save();
    q.translate(270, 270);
    q.rotate(angle);
    q.drawImage(tub, -270, -270, 540, 540);
    q.restore();
    for (const c of chars) {
      q.save();
      q.translate(c.x + 2 * sin(t * 0.9 + c.size), c.y + 4 * sin(t * 1.2 + c.size));
      q.rotate(c.rot + 0.022 * sin(c.size + t));
      let d = c.size * 1.24;
      q.drawImage(c.img, -d / 2, -d / 2, d, d);
      q.restore();
    }
    if (found > 0) {
      let f = 1 - smooth((0.7 - found) / 0.7);
      q.save();
      q.translate(270, 251 - (1 - f) * 80 + 12 * sin(t * 5));
      q.rotate(-0.4 + sin(5 * t) * 0.3);
      q.scale(f, f);
      q.drawImage(mate, -65, -65, 130, 130);
      q.restore();
    }
    for (let i = 0; i < air.length; i++) {
      let b = air[i],
        x = b.x + 12 * sin(b.s + t),
        y = 480 - ((b.y + t * (14 + 2 * b.r) + angle * 13) % 490),
        r = b.r;
      q.drawImage(bubble.canvas, x - r, y - r, r * 2, r * 2);
    }
    water(t, e, false);
    const lift = quack > 0 && !reduced.matches ? sin((PI * quack) / 0.72) * 50 : 0;
    let dx = 280 + 12 * sin(t * 1.1) + e * 32 * sin(t * 3.8),
      dy = surface(dx, t, e) - 43 - lift,
      tilt = 0.053 * sin(t * 1.6) + 0.175 * sin(t * 4) * e - lift * 0.0038;
    q.save();
    q.translate(dx, dy);
    q.rotate(tilt);
    q.drawImage(ducky[+(quack > 0.38)], -82, -80, 164, 160);
    if (!quack) {
      let y = -76 + cos(t * 2) * 2;
      oval(q, 6, y, 15, 15, radial(q, 0, y - 8, 23, "#fffef9", "#ffe1bc", "#d99c53"), "#fff4d6", 1);
      oval(q, 1, y - 8, 6, 3, "#fffdf8b2", null, 0, -0.3);
    }
    q.restore();
    duck.style.left = dx / 5.4 - 13.5 + "%";
    duck.style.top = dy / 5.4 - 13.5 + "%";
    water(t, e, true);
    fountain(t, e);
    for (let p of drops) {
      q.save();
      q.globalAlpha = clamp(p.life * 3, 0, 1);
      q.drawImage(bubble.canvas, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      q.restore();
    }
    q.drawImage(glass, 0, 0, 540, 540);
  }
  // 小步长积分。速度场随电机转速变化，碰撞分开处理法向反弹和切向自旋。
  function physics(dt: number, e: number, returning: boolean) {
    for (const c of chars) {
      const X = c.x - 270,
        Y = c.y - 270,
        [hx, hy, ha] = c.home;
      const depth = clamp((c.y + c.radius - surface(c.x, elapsed, e)) / 64, 0, 1);
      const drive = 3.9 * e,
        pull = returning ? 54 : 0;
      c.vx += dt * ((-drive * Y - c.vx) * (2.2 + depth) + pull * (hx - c.x));
      c.vy +=
        dt *
        ((drive * X - c.vy) * (2.2 + depth) + (620 - depth * 1550) * (returning ? 0 : 1) + pull * (hy - c.y));
      if (returning) {
        c.vx *= 1 - 10 * dt;
        c.vy *= 1 - 10 * dt;
        let d = c.rot - ha;
        d -= round(d / TAU) * TAU;
        c.w += dt * (-d * 68 - 14 * c.w);
      } else c.w += (drive * 0.88 - c.w) * 1.6 * dt;
      c.rot += c.w * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (!returning && depth > 0 && c.vy > 140 && rnd() < 0.25) spray(c.x, c.y + c.radius - 12, 4, 260);
    }
    for (let i = 0; i < chars.length; i++) {
      let c = chars[i];
      for (let k = 0; k < i; k++) {
        let b = chars[k],
          x = c.x - b.x,
          y = c.y - b.y,
          d = hypot(x, y) || 0.01,
          over = c.radius + b.radius - d;
        if (over <= 0) continue;
        x /= d;
        y /= d;
        c.x += x * over * 0.5;
        c.y += y * over * 0.5;
        b.x -= x * over * 0.5;
        b.y -= y * over * 0.5;
        const impulse = min(0, (c.vx - b.vx) * x + (c.vy - b.vy) * y) * 0.87;
        c.vx -= x * impulse;
        c.vy -= y * impulse;
        b.vx += x * impulse;
        b.vy += y * impulse;
        c.w += impulse * 0.006;
        b.w -= impulse * 0.006;
      }
      let x = c.x - 270,
        y = c.y - 270,
        d = hypot(x, y) || 1,
        over = d + c.radius - 257;
      if (over > 0) {
        x /= d;
        y /= d;
        c.x -= x * over;
        c.y -= y * over;
        let kick = max(0, c.vx * x + c.vy * y) * 1.78;
        c.vx -= kick * x;
        c.vy -= kick * y;
        c.w += kick * 0.003;
      }
    }
  }

  let last = 0,
    lastDraw = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (reduced.matches && lastDraw && !found && !quack) return;
    if (!busy && !tumble && !jolt && !found && !quack && !drops.length && now - lastDraw < 48) return;
    spin = busy ? smooth((now - started) / 440) : 0;
    const motion = !reduced.matches,
      energy = motion ? max(spin, min(0.82, tumble * 1.8) * smooth((now - started) / 440)) : 0;
    if (motion) {
      elapsed += dt;
      angle += dt * energy * 4.6;
      if (busy || tumble > 0 || jolt > 0) {
        const n = Math.ceil(dt / 0.008);
        for (let i = 0; i < n; i++) physics(dt / n, energy, tumble < 0.3 && !busy);
        if (rnd() < energy * 0.2) {
          let x = 50 + rnd() * 426;
          spray(x, surface(x, elapsed, energy), 6, 280);
        }
      }
      for (let p of drops) {
        p.life -= dt;
        p.vy += 640 * dt;
        p.x += dt * p.vx;
        p.y += dt * p.vy;
      }
      drops = drops.filter((p) => p.life > 0 && p.y < 530);
    }
    quack = max(0, quack - dt);
    tumble = max(0, tumble - dt);
    jolt = max(0, jolt - dt);
    found = max(0, found - dt);
    draw(elapsed, energy);
    lastDraw = now;
  }
  function redraw() {
    lastDraw = 0;
    draw(elapsed, 0);
  }

  function settle() {
    for (const c of chars) {
      [c.x, c.y, c.rot] = c.home;
      c.vx = c.vy = c.w = 0;
    }
    tumble = jolt = spin = 0;
    drops = [];
    redraw();
  }
  texture();
  redraw();
  raf = requestAnimationFrame(frame);
  reduced.addEventListener("change", settle);
  mobile.addEventListener("change", texture);
  return {
    dispose() {
      cancelAnimationFrame(raf);
      reduced.removeEventListener("change", settle);
      mobile.removeEventListener("change", texture);
    },
    letters(unique: string[], family: string) {
      face = family;
      loadLetters(unique);
      redraw();
    },
    run(value: boolean) {
      if (value === busy) return;
      busy = value;
      if (value) {
        started = performance.now();
        spray(330, 394, 12, 300);
      } else if (reduced.matches) settle();
      else {
        tumble = 1.08;
        jolt = 2.1;
      }
    },
    quack() {
      quack = 0.72;
      spray(286, 420, 27, 400);
      redraw();
    },
    pair() {
      found = 3.1;
      spray(252, 396, 39, 460);
      redraw();
    },
    spin() {
      if (reduced.matches) {
        angle += PI / 3;
        redraw();
        return;
      }
      if (!busy) {
        started = performance.now();
        tumble = 1.25;
        jolt = 1.96;
      }
      for (const c of chars) {
        c.vx += 180;
        c.vy -= 300 * rnd();
      }
      spray(152, 376, 24, 427);
    },
  };
}
