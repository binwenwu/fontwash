import * as T from "three";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import {
  group,
  box,
  oval,
  drum,
  mesh,
  plate,
  rounded,
  shade,
  tube,
  label,
  half,
  pi,
  bright,
  weld,
  metal,
  activate,
  type Kit,
  type Control,
} from "./parts";

function shell(g: T.Group, k: Kit) {
  const body = group(g);
  const { orange, inner, black, chrome } = k;
  box(body, black, 0, 0.102, 0.33, 8.38, 0.19, 7.67, 0.09);
  box(body, orange, 0, 0.293, 0.33, 8.66, 0.419, 7.96, 0.163);
  box(body, inner, 0, 0.67, -1.12, 8.38, 1.02, 4.42, 0.12);
  box(body, orange, 0, 1.01, -2.05, 8.61, 1.75, 2.87, 0.26);
  box(body, black, 0, 1.91, -2.12, 8.2, 0.19, 2.28, 0.09);
  // 左右侧板沿机器前后方向挤出，侧面和键盘有相同的倾角。
  const outline = new T.Shape();
  outline.moveTo(-3.23, 0.37);
  outline.lineTo(4, 0.37);
  outline.lineTo(4, 0.445);
  outline.lineTo(0.45, 1.67);
  outline.lineTo(-0.59, 2.46);
  outline.lineTo(-1.43, 2.46);
  outline.quadraticCurveTo(-1.72, 2.46, -1.85, 2.14);
  outline.lineTo(-2, 1.72);
  outline.lineTo(-3.23, 1.67);
  outline.closePath();
  for (const s of [-1, 1]) {
    const side = plate(body, orange, outline, 0.17, 0.145, s * 4.065 + 0.085);
    side.rotation.y = -half;
    drum(body, chrome, 3.78 * s, 0.34, 4.312, 0.065, 0.024, "z");
    box(body, black, 3.78 * s, 0.34, 4.326, 0.09, 0.012, 0.006).rotation.z = -0.85;
  }
  const inset = group(body, 0, 1.13, 2.36, -half + 0.337);
  box(inset, inner, 0, -1.535, -0.13, 5.588, 0.597, 0.183, 0.067);
  box(inset, black, 0, 0.04, -0.418, 8.13, 3.955, 0.201, 0.07);
  const frame = rounded(8.429, 3.905, 0.415);
  const well = new T.Shape();
  well.moveTo(-3.65, 1.86);
  well.lineTo(2.99, 1.86);
  well.quadraticCurveTo(3.331, 1.86, 3.331, 1.548);
  well.lineTo(3.331, -1.06);
  well.quadraticCurveTo(3.331, -1.386, 3.025, -1.386);
  well.lineTo(2.944, -1.386);
  well.quadraticCurveTo(2.838, -1.386, 2.838, -1.576);
  well.quadraticCurveTo(2.838, -1.851, 2.668, -1.851);
  well.lineTo(-2.668, -1.851);
  well.quadraticCurveTo(-2.838, -1.851, -2.838, -1.576);
  well.quadraticCurveTo(-2.838, -1.386, -2.944, -1.386);
  well.lineTo(-3.644, -1.386);
  well.quadraticCurveTo(-3.982, -1.386, -3.982, -1.06);
  well.lineTo(-3.982, 1.548);
  well.quadraticCurveTo(-3.982, 1.86, -3.65, 1.86);
  frame.holes.push(well);
  plate(inset, orange, frame, 0.19, 0.113, 0, 0, -0.262);
  // 将带 U 形开口的整张金属板连续弯折，保留卷边。
  const hood = new T.Shape();
  hood.moveTo(-3.94, 2.574);
  hood.lineTo(-1.34, 2.574);
  hood.bezierCurveTo(-2.818, 1.536, -1.24, 1.025, 0, 1.025);
  hood.bezierCurveTo(1.24, 1.025, 2.818, 1.536, 1.34, 2.574);
  hood.lineTo(3.94, 2.574);
  hood.quadraticCurveTo(4.172, 2.574, 4.172, 2.292);
  hood.lineTo(4.172, 0.157);
  hood.quadraticCurveTo(4.172, -0.017, 3.925, -0.017);
  hood.lineTo(-3.925, -0.017);
  hood.quadraticCurveTo(-4.172, -0.017, -4.172, 0.157);
  hood.lineTo(-4.172, 2.292);
  hood.quadraticCurveTo(-4.172, 2.574, -3.94, 2.574);
  const top = plate(body, orange, hood, 0.14, 0.113);
  const flat = top.geometry;
  const geo = new TessellateModifier(0.221, 9).modify(flat);
  flat.dispose();
  const { position: p, normal: n } = geo.attributes;
  for (let i = 0; i < p.count; i++) {
    const u = p.getY(i),
      d = p.getZ(i) - 0.253,
      a = 0.898 + 0.673 * T.MathUtils.clamp((u - 1.168) / 0.55, 0, 1);
    const first = Math.min(u, 1.168),
      end = Math.max(0, u - 1.718);
    const y = 1.722 + 0.623 * first + 0.817 * (Math.sin(a) - Math.sin(0.898));
    const z = 0.546 - 0.782 * first + 0.817 * (Math.cos(a) - Math.cos(0.898)) - end;
    p.setXYZ(i, p.getX(i), y + Math.sin(a) * d, z + Math.cos(a) * d);
    n.setXYZ(
      i,
      n.getX(i),
      n.getY(i) * Math.cos(a) + n.getZ(i) * Math.sin(a),
      -n.getY(i) * Math.sin(a) + n.getZ(i) * Math.cos(a),
    );
  }
  mesh(body, geo, orange);
  top.removeFromParent();
  weld(body);
  shade(g, 0, 0.006, 0.37, 8.68, 8.08, 0.91, 15);
  shade(g, -0.2, 0.004, 0.36, 9.46, 8.4, 0.41, 44);
  return group(g, 0, 2.22, -0.08, -0.898);
}

function buildKeyboard(g: T.Group, k: Kit, buttons: Map<string, Control>) {
  const mechanics = group(g);
  for (let i = -15; i <= 13; i++) {
    const r = group(mechanics, i * 0.247, 1.07, 2.274, 0.341);
    box(r, k.inner, 0.052, -0.147, 0, 0.084, 0.19, 3.096, 0.016);
    box(r, i % 3 === 0 ? k.gold : k.brushed, 0.052, -0.044, 0, 0.021, 0.014, 3.096, 0.005);
  }
  const rows = [
    [..."1234567890".split("").map((v) => [v]), ["-", "_"], ["=", "+"], ["Backspace", "←", 1.16]],
    [..."QWERTYUIOP".split("").map((v) => [v]), ["[", "{"], ["]", "}"]],
    [..."ASDFGHJKL".split("").map((v) => [v]), [";", ":"], ["'", '"'], ["Enter", "↵", 1.58]],
    [["Shift", "↑", 1.45], ..."ZXCVBNM".split("").map((v) => [v]), [",", "<"], [".", ">"], ["/", "?"]],
    [[" ", "", 9.65]],
  ];
  const shift = new Map<string, string>();
  rows.forEach((row, index) => {
    const z = 1.041 + index * 0.722,
      y = 1.82 - 0.35 * (z - 0.46);
    const dy = [0.035, 0.016, 0.009, 0.007, 0.005][index];
    const unit = [0.515, 0.551, 0.55, 0.562, 0.548][index];
    let x = (index === 4 ? 0 : -0.324) + (-row.reduce((a, v) => a + Number(v[2] || 1), 0) * unit) / 2;
    drum(mechanics, k.inner, 0, y - 0.316, z - 0.317, 0.042, 7.8);
    row.forEach(([code, symbol, ratio]) => {
      const id = String(code),
        space = Number(ratio || 1) * unit,
        w = space - 0.082,
        h = index === 4 ? 0.48 : 0.463;
      x += space / 2;
      if (symbol && !ratio) shift.set(id, String(symbol));
      if (index === 0 && ratio === undefined && Number.isInteger(Number(code)))
        shift.set(id, ")!@#$%^&*("[Number(code)]);
      const base = group(mechanics, x, y - 0.28, z - 0.12);
      box(base, k.brushed, 0, 0.012, 0, 0.063, 0.45, 0.13, 0.012).rotation.x = 0.32;
      box(base, k.inner, 0, -0.054, 0.03, 0.17, 0.15, 0.18, 0.025);
      if (index < 4) {
        box(base, k.brushed, 0.182, 0.048, -0.167, 0.031, 0.231, 0.75, 0.006).rotation.x = 0.397;
        box(base, k.inner, 0.134, 0.012, -0.114, 0.063, 0.236, 0.926, 0.009).rotation.x = 0.397;
        drum(base, k.gold, 0.205, 0.039, -0.184, 0.045, 0.046);
      }
      const a = group(g, x, y + dy, z, -half + (index === 4 ? 0.461 : 0.592));
      const cap = id === "Enter" ? k.blue : k.porcelain;
      box(a, k.inner, 0, 0, -0.19, w - 0.071, h - 0.077, 0.117, 0.051);
      plate(a, cap, rounded(w - 0.119, h - 0.132, 0.092), 0.165, 0.049, 0, 0, -0.119);
      if (id !== " ")
        label(
          a,
          ratio ? String(symbol) : id,
          id === "Enter" ? "#fffcdd" : "#211815",
          0,
          0,
          0.114,
          w * 0.707,
          id === "Enter" ? 0.395 : 0.305,
          "600 96px Georgia, Arial, sans-serif",
        );
      activate(a, id, buttons);
      x += space / 2;
    });
  });
  weld(mechanics);
  return shift;
}

function carriage(g: T.Group, k: Kit) {
  const fixed = group(g),
    roller = group(g, 0, 2.89, -2.354);
  const { chrome, black, brushed, orange, inner } = k;
  drum(roller, black, 0, 0, 0, 0.458, 7.63);
  drum(fixed, k.black, -0.085, 2.89, -2.354, 0.469, 6.74);
  drum(fixed, chrome, 0, 2.89, -2.338, 0.158, 9.52);
  drum(fixed, chrome, 0, 3.58, -2.7, 0.064, 8.65);
  drum(fixed, chrome, 0, 3.265, -1.697, 0.058, 7.49);
  for (const s of [-1, 1]) {
    drum(fixed, black, s * 2.51, 3.265, -1.697, 0.137, 0.462);
    for (const x of [3.45, 3.62, 3.78, 4.09]) {
      drum(fixed, x === 3.62 ? black : chrome, x * s, 2.89, -2.338, 0.53, 0.078);
    }
    box(fixed, orange, 3.93 * s, 2.485, -2.3, 0.21, 1.51, 1.18, 0.098);
    drum(fixed, orange, 3.93 * s, 2.89, -2.338, 0.618, 0.215);
    box(fixed, chrome, 3.668 * s, 3.298, -2.206, 0.094, 0.18, 1.17, 0.04).rotation.x = 0.148;
    box(fixed, chrome, 3.665 * s, 3.445, -2.66, 0.162, 0.61, 0.26, 0.064);
    drum(fixed, chrome, 3.68 * s, 3.26, -1.695, 0.127, 0.11);
    drum(roller, black, 4.52 * s, 0, 0, 0.505, 0.32, "x", 72);
    drum(roller, brushed, 4.744 * s, 0, 0, 0.412, 0.045);
    drum(roller, black, 4.782 * s, 0, 0, 0.227, 0.041);
    for (let j = 0; j < 54; j++) {
      const t = (j * pi) / 27;
      box(
        roller,
        black,
        4.52 * s,
        0.509 * Math.cos(t),
        0.509 * Math.sin(t),
        0.315,
        0.05,
        0.038,
        0.009,
      ).rotation.x = t;
    }
  }
  tube(
    fixed,
    chrome,
    [
      [-4, 3.58, -2.7],
      [-4.42, 3.6, -2.7],
      [-4.53, 3.59, -2.51],
      [-4.52, 3.53, -2.17],
      [-5.036, 2.99, -0.51],
      [-5.085, 2.83, -0.2],
    ],
    0.098,
  );
  oval(fixed, chrome, -5.097, 2.785, -0.126, 0.183, 0.18, 0.395).rotation.x = 0.32;
  drum(fixed, chrome, -4.286, 3.564, -2.7, 0.2, 0.15);
  // 字杆篮与活动字锤
  box(fixed, inner, 0, 2.14, -1.34, 4.14, 0.16, 1.38, 0.04);
  const bars = [];
  for (let i = -24; i <= 24; i++) {
    const t = i * 0.0607;
    const hub = group(g, 0, 2.648, -1.803, 0.069);
    hub.rotation.y = t;
    const bar = group(hub, 0, 0, 1.562);
    box(bar, i % 2 ? brushed : chrome, 0, -0.176, -0.426, 0.034, 0.107, 0.924, 0.006).rotation.x = 0.406;
    box(bar, k.brushed, 0, 0.087, -0.886, 0.042, 0.221, 0.118, 0.008);
    box(bar, inner, 0, 0.209, -0.886, 0.045, 0.035, 0.068);
    bars.push(bar);
  }
  for (const s of [-1, 1]) {
    tube(
      fixed,
      brushed,
      [
        [0.24 * s, 2.48, -1.59],
        [0.164 * s, 2.86, -1.58],
        [0.125 * s, 3.063, -1.695],
      ],
      0.032,
    );
  }
  for (const r of [1.59, 1.696, 0.741]) {
    tube(
      fixed,
      r < 1 ? brushed : inner,
      Array.from({ length: 30 }, (_, i) => {
        const a = (i - 14.5) * 0.096;
        return [Math.sin(a) * r, r < 1 ? 2.796 : 2.239, -1.864 + r * Math.cos(a)];
      }),
      0.039,
    );
  }
  for (const s of [-1, 1]) {
    const ribbon = group(fixed, s * 1.026, 2.882, -1.63);
    ribbon.rotation.y = s * 0.091;
    box(ribbon, k.black, 0, 0.087, 0, 1.866, 0.167, 0.026);
    box(ribbon, k.blue, 0, -0.075, 0, 1.866, 0.159, 0.024);
    box(ribbon, chrome, -s * 0.903, 0.002, 0.038, 0.055, 0.423, 0.058, 0.024);
    box(ribbon, chrome, -s * 0.783, -0.187, 0.038, 0.274, 0.053, 0.058, 0.017);
    for (let i = 0; i < 3; i++)
      drum(fixed, brushed, s * (0.302 + 0.241 * i), 2.718, -1.423, 0.044, 0.107, "z");
  }
  weld(fixed);
  weld(roller);
  return { roller, bars };
}
export function writer(scene: T.Scene, k: Kit, buttons: Map<string, Control>, plaque: string) {
  const root = group(scene);
  const panel = shell(root, k);
  const letters = new SVGLoader().parse(plaque).paths.flatMap((path) => SVGLoader.createShapes(path));
  const logo = new T.ExtrudeGeometry(letters, {
    depth: 31,
    bevelEnabled: true,
    bevelThickness: 9,
    bevelSize: 8,
    bevelSegments: 3,
    curveSegments: 10,
  });
  logo.center();
  logo.rotateX(Math.PI);
  logo.scale(0.000572, 0.000551, 0.00108);
  const script = metal(0xffe4ac, 0.192, 0.784);
  mesh(panel, logo, script, -2.427, -0.037, 0.049);
  tube(
    panel,
    script,
    [
      [-2.634, -0.365, 0.052],
      [-2.238, -0.324, 0.053],
      [-1.26, -0.279, 0.056],
    ],
    0.019,
  );
  const symbols = buildKeyboard(root, k, buttons);
  const { roller, bars } = carriage(root, k);
  const duck = duckling(root, k);
  duck.position.set(3.666, 2.973, -0.957);
  duck.scale.setScalar(0.905);
  shade(root, 3.666, 2.642, -1.039, 0.644, 0.403, 0.715);
  const selector = group(panel, 3.015, -0.037, 0.031);
  plate(selector, k.chrome, rounded(1.836, 0.711, 0.092), 0.039, 0.028);
  plate(selector, metal(0xe6d7bc, 0.395, 0.446), rounded(1.795, 0.677, 0.075), 0.031, 0.02, 0, 0, 0.057);
  box(selector, k.black, 0, -0.158, 0.12, 1.361, 0.143, 0.057, 0.028);
  for (const s of [-1, 1]) {
    drum(selector, k.chrome, s * 0.804, -0.238, 0.132, 0.055, 0.045, "z");
    box(selector, k.black, s * 0.804, -0.238, 0.157, 0.068, 0.008, 0.009).rotation.z = s * 0.64;
  }
  const choices = ["woff2", "woff", "ttf"];
  const switches = choices.map((id, index) => {
    const x = (index - 1) * 0.553;
    const slot = group(selector, x, 0, 0.135);
    slot.userData.action = id;
    label(slot, id.toUpperCase(), "#1f1a18", 0, 0.195, 0, 0.512, 0.211);
    box(slot, k.inner, 0, -0.006, 0, 0.017, 0.157, 0.012);
    drum(slot, k.black, 0, 0.055, 0.005, 0.024, 0.033, "z");
    box(slot, new T.MeshBasicMaterial({ visible: false }), 0, 0, 0.003, 0.56, 0.771, 0.132);
    return slot;
  });
  const pin = group(selector, -0.553, -0.14, 0.121, 0.577);
  drum(pin, k.black, 0, 0, 0.059, 0.142, 0.083, "z");
  drum(pin, k.gold, 0, 0, 0.131, 0.106, 0.103, "z");
  drum(pin, k.chrome, 0, 0, 0.252, 0.059, 0.15, "z");
  oval(pin, k.chrome, 0, 0, 0.339, 0.118);
  pin.userData.action = "pin";
  const base = group(root, 3.723, 1.25, 2.164, -half + 0.337);
  base.userData.action = "compress";
  plate(base, k.chrome, rounded(0.36, 2.191, 0.15), 0.038, 0.025, 0, 0, 0.012);
  plate(base, k.black, rounded(0.239, 1.817, 0.108), 0.03, 0.015, 0, 0, 0.075);
  for (const s of [-1, 1]) drum(base, k.gold, 0, s * 0.998, 0.088, 0.043, 0.031, "z");
  const lever = group(base, 0, 0, 0.109, -0.529);
  drum(lever, k.blue, 0, 0, 0.562, 0.188, 1.061, "z", 36, 0.091);
  drum(lever, k.chrome, 0, 0, 1.036, 0.226, 0.21, "z");
  lever.rotation.y = 0.328;
  const knob = group(lever, 0, 0, 1.179, 0.529);
  oval(knob, k.porcelain, 0, 0, 0, 0.383, 0.382, 0.293);
  const text = label(
    knob,
    "压缩",
    "#201a16",
    0,
    0,
    0.312,
    0.531,
    0.345,
    "900 94px PingFang SC, sans-serif",
  );
  root.userData.action = "enter";
  text.position.x = -0.042;
  text.rotation.y = -0.177;
  return { root, roller, bars, symbols, duck, lever, knob, base, switches, pin };
}

function duckling(scene: T.Object3D, k: Kit) {
  const duck = group(scene);
  const amber = metal(0xffbc03, 0.234, 0.083),
    beak = metal(0xf34409, 0.24, 0.06);
  oval(duck, amber, 0.021, -0.124, 0, 0.392, 0.228, 0.245);
  oval(duck, amber, -0.157, 0.168, 0, 0.226, 0.211, 0.205);
  oval(duck, amber, 0.294, -0.073, 0, 0.169, 0.106, 0.177).rotation.z = 0.724;
  for (const s of [-1, 1]) {
    oval(duck, amber, 0.063, -0.123, s * 0.196, 0.172, 0.089, 0.061).rotation.z = -0.233;
    oval(duck, k.black, -0.274, 0.213, s * 0.168, 0.037);
    oval(duck, bright(0xfffbee), -0.291, 0.226, s * 0.199, 0.009);
  }
  oval(duck, beak, -0.381, 0.132, 0, 0.118, 0.042, 0.111).rotation.z = -0.22;
  oval(duck, beak, -0.377, 0.091, 0, 0.093, 0.026, 0.097).rotation.z = 0.057;
  weld(duck);
  duck.userData.action = "duck";
  return duck;
}
