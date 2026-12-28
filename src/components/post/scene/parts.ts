import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Parent = T.Object3D;
export const pi = Math.PI,
  half = pi / 2;
export function group(parent: Parent, x = 0, y = 0, z = 0, angle = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.x = angle;
  parent.add(g);
  return g;
}
export function mesh<G extends T.BufferGeometry>(
  parent: Parent,
  geo: G,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const m = new T.Mesh(geo, material);
  m.castShadow = m.receiveShadow = !material.transparent;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function box(
  g: Parent,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) {
  return mesh(
    g,
    r ? new RoundedBoxGeometry(w, h, d, r > 0.11 ? 4 : 2, r) : new T.BoxGeometry(w, h, d),
    m,
    x,
    y,
    z,
  );
}
export function drum(
  g: Parent,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  axis = "x",
  n = 40,
  r2 = r,
) {
  const a = mesh(g, new T.CylinderGeometry(r, r2, h, n), m, x, y, z);
  if (axis === "x") a.rotation.z = -half;
  if (axis === "z") a.rotation.x = half;
  return a;
}
export function oval(g: Parent, m: T.Material, x: number, y: number, z: number, a: number, b = a, c = a) {
  const obj = mesh(g, new T.SphereGeometry(1, 32, 20), m, x, y, z);
  obj.scale.set(a, b, c);
  return obj;
}
export function tube(g: Parent, m: T.Material, pts: number[][], r: number, n = 28, s = 10) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
  return mesh(g, new T.TubeGeometry(curve, n, r, s, false), m);
}
export function rounded(w: number, h: number, r: number, x = 0, y = 0) {
  const a = x - w / 2,
    b = x + w / 2,
    c = y - h / 2,
    d = y + h / 2;
  const p = new T.Shape();
  p.moveTo(a + r, c);
  p.lineTo(b - r, c);
  p.absarc(b - r, c + r, r, -half, 0, false);
  p.lineTo(b, d - r);
  p.absarc(b - r, d - r, r, 0, half, false);
  p.lineTo(a + r, d);
  p.absarc(a + r, d - r, r, half, pi, false);
  p.lineTo(a, c + r);
  p.absarc(a + r, c + r, r, pi, pi + half, false);
  p.closePath();
  return p;
}
export function plate(g: Parent, m: T.Material, path: T.Shape, d: number, r: number, x = 0, y = 0, z = 0) {
  const geo = new T.ExtrudeGeometry(path, {
    depth: d,
    bevelEnabled: r > 0,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 5,
    curveSegments: 12,
  });
  return mesh(g, geo, m, x, y, z);
}
export function texture(w: number, h: number, paint?: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint?.(c.getContext("2d")!);
  const map = new T.CanvasTexture(c);
  map.anisotropy = 8;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function label(
  g: Parent,
  txt: string,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  font = "bold 90px Arial, PingFang SC, sans-serif",
) {
  const width = Math.max(96, Math.ceil((w / h) * 128));
  const map = texture(width, 128, (c) => {
    c.fillStyle = color;
    c.font = font;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(txt, width / 2, 68, width - 4);
  });
  const m = new T.MeshBasicMaterial({
    color: new T.Color(1.45, 1.45, 1.45),
    map,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const plane = mesh(g, new T.PlaneGeometry(w, h), m, x, y, z);
  const en: Record<string, string> = {
    换字体: "Load font",
    压缩: "Press",
    宋: "Serif",
    黑: "Sans",
    邮: "FW",
  };
  if (Object.hasOwn(en, txt))
    plane.userData.language = (english: boolean) => {
      const c = map.image.getContext("2d") as CanvasRenderingContext2D;
      c.clearRect(0, 0, width, 128);
      c.fillText(english ? en[txt] : txt, width / 2, 68, width - 4);
      map.needsUpdate = true;
    };
  return plane;
}
export function random(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
}
export const metal = (color: number, roughness = 0.36, metalness = 0.12) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export const bright = (color: number) =>
  new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(2.5), toneMapped: false });
export function materials() {
  const rand = random(16);
  const grain = texture(256, 256, (c) => {
    const img = c.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = img.data[i + 1] = img.data[i + 2] = rand() * 255;
      img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.colorSpace = T.NoColorSpace;
  const paint = (color: number, roughness = 0.3, amount = 0.002) => {
    const m = metal(color, roughness, 0.13);
    m.bumpMap = grain;
    m.bumpScale = amount;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec3 localPaint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlocalPaint=position;",
        );
      shader.fragmentShader =
        "varying vec3 localPaint;\n" +
        shader.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `
        vec2 uvCast=vec2(localPaint.x+.319*localPaint.z,localPaint.y-.719*localPaint.z);
        float grain=texture2D(bumpMap,uvCast*.33).r;
        float stain=texture2D(bumpMap,uvCast*.019).r;
        vec2 dents=vec2(grain,texture2D(bumpMap,uvCast*.35+.23).r)-.5;
        normal=normalize(normal+vec3(dents,0.)*min(.32,bumpScale*17.));
        diffuseColor.rgb*=.945+.073*grain+.039*stain;
        roughnessFactor=clamp(roughnessFactor+.087*(grain-.5),.09,.95);
      `,
        );
    };
    return m;
  };
  return {
    grain,
    paint,
    orange: paint(0xe94904, 0.204, 0.0055),
    darkOrange: paint(0xb63208),
    cream: paint(0xf5dbbb, 0.28),
    porcelain: paint(0xfbe1bb, 0.33),
    chrome: metal(0xe4e7f5, 0.155, 0.94),
    brushed: metal(0xa69991, 0.34, 0.78),
    gold: metal(0xc39857, 0.28, 0.78),
    black: metal(0x151317, 0.47, 0.18),
    inner: metal(0x291910, 0.64, 0.45),
    navy: paint(0x202535, 0.324),
    blue: paint(0x0b338b, 0.245),
    milky: paint(0xffebcf, 0.31),
  };
}
export type Kit = ReturnType<typeof materials>;
export function halo(
  g: Parent,
  color: number,
  x: number,
  y: number,
  z: number,
  size: number,
  opacity: number,
) {
  const map = texture(128, 128, (c) => {
    const a = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    a.addColorStop(0, "white");
    a.addColorStop(0.32, "#ffffff70");
    a.addColorStop(1, "#ffffff00");
    c.fillStyle = a;
    c.fillRect(0, 0, 128, 128);
  });
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      color,
      map,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity,
    }),
  );
  sprite.position.set(x, y, z);
  sprite.scale.setScalar(size);
  g.add(sprite);
  return sprite;
}
export function shade(
  g: Parent,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  strength = 0.84,
  blur = 30,
) {
  const map = texture(512, 512, (c) => {
    c.filter = "blur(" + blur + "px)";
    c.fillStyle = "#160804";
    c.beginPath();
    c.roundRect(60, 60, 392, 392, 45);
    c.fill();
  });
  const m = mesh(
    g,
    new T.PlaneGeometry(w * 1.3, d * 1.3),
    new T.MeshBasicMaterial({ transparent: true, opacity: strength, map, depthWrite: false }),
    x,
    y,
    z,
  );
  m.rotation.x = -half;
  return m;
}
// 合并固定零件，保留可拾取的独立运动件和父节点的变换。
export function weld(g: T.Group) {
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert();
  const old: T.Mesh[] = [];
  g.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material.transparent || o.userData.action) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!batches.has(o.material)) batches.set(o.material, []);
    batches.get(o.material)!.push(geo);
    old.push(o);
  });
  old.forEach((o) => {
    o.removeFromParent();
    o.geometry.dispose();
  });
  for (const [m, arr] of batches) {
    mesh(g, mergeGeometries(arr), m);
    arr.forEach((o) => o.dispose());
  }
}
export type Control = { root: T.Group; x: number; y: number; z: number; pressed: number };
export function activate(g: T.Group, name: string, buttons: Map<string, Control>) {
  g.userData.action = name;
  buttons.set(name, { root: g, ...g.position, pressed: -100 });
}
