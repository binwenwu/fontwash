import * as T from "three";
import {
  group,
  drum,
  mesh,
  tube,
  oval,
  box,
  metal,
  bright,
  halo,
  weld,
  random,
  half,
  pi,
  shade,
  texture,
  type Kit,
} from "./parts";
import { airmail } from "./paper";
import { coast, curtains } from "./coast";

// 将窗棂和枝叶的投影沿日光方向落在木纹及灰墙上，保留物体投射的实时阴影。
function sunlight(material: T.MeshStandardMaterial, mask: T.Texture, intensity: number) {
  const compile = material.onBeforeCompile;
  const id = material.customProgramCacheKey();
  material.customProgramCacheKey = () => id + "-day-" + intensity;
  material.onBeforeCompile = (shader, r) => {
    compile.call(material, shader, r);
    shader.uniforms.shadeMask = { value: mask };
    shader.vertexShader =
      "varying vec3 sunRay;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsunRay=(modelMatrix*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      "varying vec3 sunRay;uniform sampler2D shadeMask;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec2 opening=sunRay.xz+sunRay.y*1.38;
      float beam=texture2D(shadeMask,(opening+vec2(.31,1.28))/21.).r;
      outgoingLight*=vec3(.792,.816,.848)+vec3(2.61,2.25,1.81)*beam*smoothstep(-1.74,.204,sunRay.y)*(1.-smoothstep(4.,15.,sunRay.x))*${intensity.toFixed(3)};
      #include <opaque_fragment>
    `,
      );
  };
}
function foliage() {
  const map = texture(1024, 1024, (c) => {
    const rnd = random(314);
    c.fillStyle = "#fff";
    c.fillRect(0, 0, 1024, 1024);
    c.filter = "blur(4px)";
    c.fillStyle = "#212027";
    c.translate(512, 512);
    c.rotate(-0.486);
    for (let i = -6; i <= 6; i++) {
      c.fillRect(i * 158 - 21, -820, 43, 1640);
      c.fillRect(-820, i * 229 - 13, 1640, 33);
    }
    for (let i = 0; i < 53; i++) {
      c.save();
      c.translate(rnd() * 1460 - 730, rnd() * 1460 - 730);
      c.fillStyle = i % 3 ? "#29272d" : "#615046";
      for (let j = 0; j < 12; j++) {
        c.beginPath();
        c.ellipse(
          rnd() * 110 - 55,
          rnd() * 130 - 65,
          6 + rnd() * 11,
          11 + rnd() * 24,
          rnd() * 6,
          0,
          pi * 2,
        );
        c.fill();
      }
      c.restore();
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

function woodSurface(oak: T.Texture, color: number, s = 1) {
  const mat = metal(color, 0.387, 0.04);
  mat.map = oak;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 plank;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nplank=position;");
    shader.fragmentShader =
      "varying vec3 plank;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        vec2 grain=vec2(plank.x+plank.y*.48,plank.z+plank.y)*vec2(.049,.117)*${s.toFixed(2)};
        vec3 wood=texture2D(map,grain).rgb;
        diffuseColor.rgb*=pow(max(wood,vec3(.004)),vec3(.712))*1.48;
    `,
      );
  };
  mat.customProgramCacheKey = () => "oak" + s;
  return mat;
}
function flowerpot(g: T.Group, k: Kit, rng: () => number) {
  const clay = k.paint(0xb36034, 0.528, 0.016);
  const points = [
    [0.77, 0],
    [0.872, 0.083],
    [0.891, 0.238],
    [1.09, 0.521],
    [1.251, 0.981],
    [1.234, 1.33],
    [1.091, 1.455],
    [1.118, 1.563],
    [1.176, 1.592],
    [1.171, 1.732],
    [1.049, 1.754],
    [1.004, 1.478],
  ].map(([x, y]) => new T.Vector2(x, y));
  mesh(g, new T.LatheGeometry(points, 48), clay);
  drum(g, k.inner, 0, 1.677, 0, 1.046, 0.042, "y");
  for (let j = 0; j < 3; j++)
    mesh(
      g,
      new T.TorusGeometry(1.236 - j * 0.01, 0.018, 6, 44),
      k.cream,
      0,
      1.17 + j * 0.08,
      0,
    ).rotation.x = half;
  for (let i = 0; i < 10; i++) {
    const a = rng() * 2 * pi;
    tube(
      g,
      k.inner,
      [
        [0, 1.67, 0],
        [Math.cos(a) * 0.381, 2.116, Math.sin(a) * 0.472],
        [Math.cos(a) * 1.171, 2.625, Math.sin(a) * 1.187],
      ],
      0.022,
      9,
    );
  }
}
function blossoms(g: T.Group, k: Kit, spread: number, count: number, seed: number) {
  const rand = random(seed);
  const greens = [0x314812, 0x8b9524, 0x568124, 0x22401d, 0xb4be3d].map((c) => metal(c, 0.58, 0.04));
  const petals = [0xe03359, 0xf6668c, 0xb91043, 0xfc8aa3, 0xffdae6].map((c) => metal(c, 0.64, 0.03));
  const geo = new T.IcosahedronGeometry(1, 0);
  for (let i = 0; i < count; i++) {
    const x = spread * (rand() - 0.5),
      y = rand() * 1.426 + 0.465 * Math.sin(x * 1.82),
      z = rand() * 1.494 - 0.713;
    const leaf = mesh(g, geo, greens[i % 5], x, y, z);
    leaf.scale.set(0.138 + rand() * 0.116, 0.224 + rand() * 0.231, 0.066);
    leaf.rotation.set(rand() * 1.816, rand() * 1.481, rand() * 6.283);
    if (i % 8 === 0) {
      for (let j = 0; j < 29; j++) {
        const angle = j * 2.412;
        const floret = mesh(
          g,
          geo,
          petals[j % 5],
          x + Math.cos(angle) * 0.28 * rand(),
          y + 0.317 + Math.sin(angle) * 0.273 * rand(),
          z + 0.124 + rand() * 0.281,
        );
        floret.scale.set(0.123, 0.096, 0.089);
        floret.rotation.z = angle;
      }
    }
  }
}

function fenestration(room: T.Group, k: Kit, rand: () => number, mask: T.Texture) {
  const frame = group(room, 0, 0, -12.5);
  const paint = k.paint(0x267a89, 0.49, 0.012),
    edge = metal(0x144958, 0.37, 0.113),
    sunlit = k.paint(0x58a9ac, 0.395, 0.009);
  const peel = k.paint(0xc69765, 0.59);
  const plaster = k.paint(0xe4c9b0, 0.764, 0.025);
  sunlight(plaster, mask, 0.678);
  sunlight(paint, mask, 0.611);
  box(frame, plaster, 17.76, 8.742, -0.765, 34.52, 39.556, 1.203, 0.116);
  box(frame, plaster, -11.6, 23, -0.727, 25, 20.122, 1.577, 0.077);
  function pane(x: number, width: number, turn: number, door: boolean) {
    const section = group(frame, x, 0, 0);
    section.rotation.y = turn;
    const end = door ? -7.698 : -2.779;
    for (const s of [-1, 1]) {
      const side = group(section, s * width * 0.5, 0, 0);
      box(side, paint, 0, 2.656, 0, 0.378, 20.87, 0.526, 0.049);
      box(side, sunlit, -s * 0.149, 2.66, 0.246, 0.084, 20.86, 0.091, 0.021);
      box(side, edge, s * 0.165, 2.66, 0.257, 0.044, 20.864, 0.086, 0.011);
      for (let n = 0; n < 48; n++) {
        box(
          side,
          peel,
          rand() * 0.275 - 0.139,
          rand() * 19 - 7,
          0.268,
          0.007 + rand() * 0.054,
          0.024 + rand() * 0.2,
          0.007,
        ).rotation.z = 0.43 * (rand() - 0.5);
      }
    }
    for (const y of [end, -2.03, 3.215, 8.091, 12.811])
      box(section, paint, 0, y, 0, width, 0.257, 0.346, 0.032);
    if (door) {
      box(section, paint, 0, -4.875, 0, width - 0.214, 5.446, 0.177, 0.024);
      box(section, edge, 0, -4.884, 0.106, width - 0.582, 4.849, 0.073, 0.03);
      box(section, paint, 0, -4.884, 0.168, width - 0.716, 4.721, 0.116, 0.052);
      for (const s of [-1, 1]) {
        box(section, sunlit, s * (width * 0.5 - 0.32), -4.864, 0.226, 0.081, 4.694, 0.094, 0.015);
        drum(section, k.gold, s * (width * 0.5 - 0.152), -0.845, 0.421, 0.072, 0.862, "y");
        oval(section, k.gold, s * (width * 0.5 - 0.152), -0.52, 0.458, 0.123, 0.153, 0.124);
      }
    } else {
      box(section, plaster, 0, -5.133, -0.306, width, 5.873, 0.868);
      box(section, k.milky, 0, -2.072, 0.341, width + 0.063, 0.274, 1.546, 0.086);
    }
  }
  pane(-23.534, 8.624, 0, false);
  pane(-17.365, 3.756, 0, true);
  pane(-15.782, 4.623, 0.904, true);
  pane(-4.372, 3.365, -0.903, true);
  pane(-1.787, 3.082, 0, false);
  pane(0.114, 0.742, 0, false);
  for (let i = 0; i < 6; i++) box(frame, edge, -2.675 - i * 3.69, 10.897, -0.115, 0.188, 3.494, 0.491);
  for (let i = 0; i < 3; i++) box(frame, paint, -9.375, 9.681 + i * 1.439, 0, 20.757, 0.134, 0.315);
  const outside = group(room, -10.102, 0, -22.03);
  box(outside, plaster, 0, -6.338, 0, 45.5, 3.157, 0.932);
  box(outside, k.milky, 0, -4.653, 0, 45.72, 0.247, 1.035, 0.038);
  drum(outside, sunlit, 0, -2.535, 0, 0.137, 45);
  for (let i = -10; i <= 10; i++)
    drum(outside, k.porcelain, i * 2.109, -3.541, 0, 0.103, 2.133, "y", 12, 0.164);
  const floor = group(room, 0, -7.905, 0);
  const stone = [0xcfad8f, 0xbc8668, 0xcb9577, 0xad7555].map((n) => k.paint(n, 0.52, 0.018));
  box(floor, plaster, 0, -0.179, 0, 94, 0.32, 58);
  for (let i = -12; i < 11; i++)
    for (let j = -11; j < 11; j++) {
      box(floor, stone[(i * i + j * j + j + 25) % 4], i * 1.941, -0.086, j * 1.953, 1.903, 0.175, 1.915);
    }
  const arbor = group(room, -9.544, 9.693, -13.31);
  tube(
    arbor,
    k.inner,
    [
      [-9, 1.234, -0.201],
      [-4, 0.537, -0.153],
      [0.224, 1.14, 0.303],
      [3, 0.06, 0.133],
      [7, 0.714, 1.1],
      [12, 3.28, 0.004],
    ],
    0.144,
  );
  blossoms(arbor, k, 17.46, 614, 42);
  const urn = group(room, -6.821, -6.11, -17.224);
  urn.scale.setScalar(1.837);
  flowerpot(urn, k, rand);
  blossoms(group(urn, 0, 1.829, 0), k, 3.147, 175, 173);
  weld(room);
}

function mailroom(parent: T.Group, k: Kit, wood: T.Material, rand: () => number) {
  const g = group(parent, 14.689, 0.762, -7.705);
  g.rotation.y = -0.225;
  const dark = metal(0x2b130a, 0.859),
    paper = k.paint(0xebd5b2, 0.762),
    parcel = metal(0xb98c5c, 0.629);
  box(g, dark, 0, 4.558, -1.247, 21.854, 7.885, 0.256);
  box(g, wood, 0, -3.616, -0.022, 21.884, 8.622, 2.208, 0.067);
  for (let j = 0; j <= 3; j++) {
    box(g, wood, 0, 0.639 + j * 2.636, 0.023, 22.066, 0.196, 2.56, 0.057);
    box(g, k.gold, 0, 0.555 + j * 2.636, 1.337, 22.049, 0.036, 0.045);
  }
  for (let i = 0; i <= 11; i++) {
    const x = -10.925 + i * 1.985;
    box(g, wood, x, 4.644, 0, 0.155, 7.845, 2.434, 0.02);
    if (i === 11) continue;
    const c = x + 0.99;
    for (let j = 0; j < 3; j++) {
      const y = 0.759 + j * 2.636;
      box(g, k.brushed, c, y - 0.117, 1.316, 0.639, 0.157, 0.039);
      box(g, paper, c, y - 0.12, 1.345, 0.56, 0.098, 0.016);
      box(g, dark, c, y - 0.115, 1.36, 0.231, 0.035, 0.015);
      if ((i + j * 3) % 6 === 2) {
        for (let t = 0; t < 2; t++) {
          box(g, parcel, c, y + 0.368 + t * 0.737, 0.119, 1.535, 0.704, 1.435, 0.079);
          box(g, paper, c + 0.1, y + 0.365 + t * 0.737, 0.116, 0.063, 0.73, 1.459);
          box(g, paper, c, y + 0.36 + t * 0.737, 0.116, 1.554, 0.055, 1.487);
        }
      } else if ((i + j) % 4 === 1) {
        for (let t = 0; t < 6; t++)
          box(
            g,
            t % 2 ? paper : k.cream,
            c,
            y + 0.088 + t * 0.137,
            0.163,
            1.564,
            0.128,
            1.283,
            0.016,
          ).rotation.y = rand() * 0.268;
      } else {
        const count = Math.floor(rand() * 5) + 2;
        for (let t = 0; t < count; t++) {
          const ht = rand() * 0.783 + 0.983;
          const side = t % 4 === 0 ? parcel : t % 4 === 1 ? k.navy : paper;
          const letter = group(g, c - 0.606 + t * 0.162, y + ht * 0.5, 0.089);
          letter.rotation.z = 0.336;
          box(letter, side, 0, 0, 0, 0.146, ht, 1.387, 0.014);
          box(letter, paper, 0, 0, 0.666, 0.133, ht * 0.94, 0.083);
        }
        if (i % 3 === 0 || i === 7) {
          const m = new T.MeshStandardMaterial({
            map: texture(420, 552, (b) => airmail(b, 420, 552)),
            roughness: 0.74,
          });
          const p = mesh(g, new T.PlaneGeometry(1.242, 1.621), m, c + 0.126, y + 0.847, 1.008);
          p.rotation.set(-0.226, 0.026, -0.111);
        }
      }
    }
    if (i % 2 === 0) {
      for (let j = 0; j < 3; j++) {
        box(g, wood, c + 0.867, -0.714 - j * 1.752, 1.211, 3.718, 1.591, 0.237, 0.064);
        oval(g, k.gold, c + 0.86, -0.672 - j * 1.752, 1.367, 0.364, 0.153, 0.104);
      }
      box(g, parcel, c + 0.364, 9.086, -0.079, 2.273, 0.762, 1.626, 0.056);
      box(g, k.inner, c + 0.39, 9.288, -0.079, 2.351, 0.068, 1.749);
    }
  }
  const clock = group(g, -6.276, 10.825, 0.218);
  drum(clock, k.inner, 0, 0, 0, 1.647, 0.282, "z", 64);
  drum(clock, k.gold, 0, 0, 0.113, 1.531, 0.198, "z", 64);
  const face = texture(512, 512, (c) => {
    c.fillStyle = "#ecd9af";
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = "#231808";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold 54px Georgia";
    for (let i = 1; i <= 12; i++)
      c.fillText(String(i), 256 + 195 * Math.sin((i * pi) / 6), 256 - 195 * Math.cos((i * pi) / 6));
    for (let i = 0; i < 60; i++) {
      c.translate(256, 256);
      c.rotate(pi / 30);
      c.translate(-256, -256);
      c.fillRect(254, 16, 4, 11);
    }
  });
  mesh(clock, new T.CircleGeometry(1.474, 64), new T.MeshStandardMaterial({ map: face }), 0, 0, 0.221);
  tube(
    clock,
    k.black,
    [
      [0.126, -0.042, 0.237],
      [0, 0, 0.24],
      [-0.863, 0.409, 0.251],
    ],
    0.044,
  );
  tube(
    clock,
    k.black,
    [
      [0, 0, 0.25],
      [0.534, 0.427, 0.25],
      [0.939, 0.643, 0.25],
    ],
    0.03,
  );
  const lantern = group(g, -3.132, 8.656, 0.352);
  const brass = metal(0x82532b, 0.264, 0.651);
  drum(lantern, brass, 0, 0.116, 0, 0.55, 0.23, "y");
  drum(lantern, brass, 0, 0.343, 0, 0.392, 0.222, "y", 32, 0.509);
  drum(lantern, brass, 0, 1.695, 0, 0.33, 0.416, "y", 32, 0.619);
  drum(lantern, k.gold, 0, 1.952, 0, 0.327, 0.101, "y");
  for (let i = 0; i < 5; i++)
    drum(
      lantern,
      brass,
      Math.sin(i * 1.257) * 0.443,
      0.975,
      Math.cos(i * 1.257) * 0.443,
      0.032,
      1.17,
      "y",
      8,
    );
  for (const y of [0.546, 1.085, 1.483])
    mesh(lantern, new T.TorusGeometry(0.471, 0.024, 8, 28), brass, 0, y, 0).rotation.x = half;
  mesh(lantern, new T.TorusGeometry(0.174, 0.037, 7, 30), brass, 0, 2.192, 0);
  oval(lantern, bright(0xffb52d), 0, 0.96, 0, 0.229, 0.504, 0.23);
  oval(lantern, bright(0xfff2b4), 0, 0.947, 0.159, 0.142, 0.331, 0.11);
  halo(lantern, 0xff9333, 0, 0.946, 0.464, 3.27, 0.79);
  const plant = group(g, 0.662, 12.333, 1.345);
  blossoms(plant, k, 7.062, 173, 297);
  const mailbox = group(parent, 15.069, -5.239, -3.051);
  const scarlet = k.paint(0xb52312, 0.29, 0.007);
  drum(mailbox, scarlet, 0, 5.896, 0, 1.481, 9.81, "y", 68);
  drum(mailbox, k.inner, 0, 0.713, 0, 1.675, 1.426, "y", 64);
  for (const y of [1.438, 1.718, 4.622, 9.151, 10.493, 10.742])
    drum(mailbox, scarlet, 0, y, 0, 1.562, 0.145, "y", 64);
  oval(mailbox, scarlet, 0, 10.843, 0, 1.866, 0.606, 1.866);
  drum(mailbox, scarlet, 0, 10.84, 0, 1.849, 0.312, "y", 64);
  drum(mailbox, scarlet, 0, 11.536, 0, 0.228, 0.229, "y");
  box(mailbox, scarlet, 0, 9.671, 1.438, 2.106, 0.821, 0.238, 0.103);
  box(mailbox, k.inner, 0, 9.745, 1.562, 1.839, 0.362, 0.131, 0.053);
  box(mailbox, scarlet, 0, 10.038, 1.636, 2.268, 0.093, 0.299, 0.039);
  weld(parent);
}

function mailbag(scene: T.Scene, k: Kit) {
  const bag = group(scene, 12.268, 2.249, 13.476);
  bag.rotation.set(0.05, -0.452, -0.211);
  const canvas = k.paint(0x202637, 0.721, 0.009),
    hide = k.paint(0x493123, 0.429, 0.006);
  box(bag, canvas, 0, 0, 0, 4.943, 6.166, 1.899, 0.497);
  box(bag, hide, 0, 1.51, 0.966, 4.899, 3.458, 0.313, 0.197);
  box(bag, canvas, 0, 1.629, 1.161, 4.883, 3.373, 0.159, 0.067);
  for (const s of [-1, 1]) {
    box(bag, hide, s * 1.824, 1.413, 1.32, 0.345, 5.102, 0.112, 0.047);
    for (const x of [-1, 1])
      box(bag, k.gold, s * 1.824 + x * 0.238, 1.923, 1.413, 0.064, 0.626, 0.087, 0.022);
    for (const y of [-1, 1])
      box(bag, k.gold, s * 1.824, 1.923 + y * 0.301, 1.413, 0.533, 0.08, 0.087, 0.022);
    drum(bag, k.gold, s * 1.824, 0.221, 1.444, 0.111, 0.092, "z");
    box(bag, canvas, s * 2.153, 8.746, 0.571, 0.384, 12.42, 0.19, 0.075).rotation.z = s * 0.052;
    for (const x of [-1, 1])
      box(bag, k.gold, s * 2.256 + x * 0.257, 5.239, 0.608, 0.089, 0.769, 0.124, 0.035);
    for (const y of [-1, 1])
      box(bag, k.gold, s * 2.256, 5.239 + y * 0.376, 0.608, 0.605, 0.099, 0.121, 0.035);
  }
  const sign = group(bag, -0.837, 1.765, 1.282);
  for (const x of [-1, 1]) box(sign, k.cream, 0.612 * x, 0, 0, 0.079, 0.84, 0.063);
  for (const y of [-1, 1]) box(sign, k.cream, 0, 0.417 * y, 0, 1.295, 0.084, 0.063);
  tube(
    sign,
    k.cream,
    [
      [-0.597, 0.389, 0.012],
      [0, -0.094, 0.012],
      [0.597, 0.389, 0.012],
    ],
    0.043,
    12,
    8,
  );
  const red = metal(0xc03423, 0.676);
  for (let i = 0; i < 14; i++)
    box(bag, i % 2 ? red : k.cream, -2.066 + i * 0.313, 0.415, 1.285, 0.308, 0.297, 0.055).rotation.z =
      -0.331;
  weld(bag);
  return bag;
}

function desk(scene: T.Scene, k: Kit, wood: T.Material) {
  const root = group(scene),
    g = group(root);
  const y = -0.432;
  box(g, wood, 0, y, 0, 22.865, 0.864, 13.593, 0.311);
  box(g, k.inner, 0, -0.915, 0, 22.539, 0.17, 12.971, 0.069);
  box(g, wood, 0, -1.475, 0, 21.989, 1.095, 12.826, 0.064);
  for (const s of [-1, 1]) {
    const x = s * 8.242;
    box(g, wood, x, -4.28, 0.05, 5.176, 6.608, 12.819, 0.128);
    for (let i = 0; i < 3; i++) {
      const dy = -1.941 - 1.92 * i;
      box(g, k.inner, x, dy, 6.48, 4.51, 1.888, 0.211, 0.049);
      box(g, wood, x, dy, 6.625, 4.418, 1.799, 0.209, 0.066);
      oval(g, k.gold, x, dy + 0.129, 6.769, 0.521, 0.231, 0.209);
      box(g, k.inner, x, dy + 0.03, 6.999, 0.73, 0.036, 0.034);
    }
    box(g, wood, s * 10.96, -4.393, 5.968, 0.428, 6.884, 0.466, 0.082);
    box(g, wood, s * 5.574, -4.393, 5.968, 0.267, 6.884, 0.466, 0.074);
  }

  weld(g);
  const chair = group(root, 1.675, -3.314, 9.057);
  chair.rotation.y = 0.29;
  drum(chair, wood, 0, -0.996, 0, 3.097, 0.433, "y", 58);
  drum(chair, k.gold, 0, -0.762, 0, 2.816, 0.034, "y", 56);
  for (const side of [-1, 1]) {
    const path = [];
    for (let i = 0; i <= 21; i++) {
      const a = (pi * i) / 21;
      path.push([
        Math.cos(a) * (side > 0 ? 3.405 : 2.684),
        -1.248 + Math.sin(a) * (side > 0 ? 4.226 : 3.578),
        2.022 + 0.428 * Math.sin(a),
      ]);
    }
    tube(chair, wood, path, 0.178, 48, 13);
  }
  weld(chair);
  return { table: root, chair };
}

export function office(scene: T.Scene, k: Kit, oak: T.Texture, software: boolean) {
  oak.wrapS = oak.wrapT = T.RepeatWrapping;
  const wood = woodSurface(oak, 0x83634f, 1.281),
    lighter = woodSurface(oak, 0x855e45, 0.761);
  const view = coast(scene, k),
    veil = curtains(scene, k);
  const building = group(scene),
    cabinets = group(scene);
  const rand = random(756),
    mask = software ? new T.Texture() : foliage();
  sunlight(wood, mask, 1.14);
  sunlight(lighter, mask, 0.62);
  fenestration(building, k, rand, mask);
  mailroom(cabinets, k, lighter, rand);
  const { table, chair } = desk(scene, k, wood);
  const bundle = group(scene, 6.54, 0, 0.714);
  bundle.rotation.y = -0.313;
  for (let i = 0; i < 11; i++)
    box(bundle, k.porcelain, 0, 0.05 + i * 0.079, 0, 3.204, 0.073, 2.137, 0.033).rotation.y =
      rand() * 0.105;
  const top = texture(640, 411, (c) => {
    airmail(c, 640, 411);
    c.fillStyle = "#305486";
    c.fillRect(469, 47, 108, 97);
    c.strokeStyle = "#fff";
    c.lineWidth = 4;
    c.strokeRect(477, 54, 91, 83);
  });
  mesh(
    bundle,
    new T.PlaneGeometry(3.204, 2.124),
    new T.MeshStandardMaterial({ map: top }),
    0,
    0.884,
    0,
  ).rotation.x = -half;
  box(bundle, k.gold, 0, 0.46, 0, 0.051, 0.912, 2.214, 0.015);
  box(bundle, k.gold, 0, 0.46, 0, 3.243, 0.92, 0.052, 0.009);
  for (const s of [-1, 1])
    tube(
      bundle,
      k.gold,
      [
        [0, 0.936, 0],
        [0.415 * s, 1.154, 0.38],
        [0.522 * s, 1.113, 0.139],
        [0.05, 0.935, 0],
      ],
      0.029,
    );
  shade(bundle, 0, 0.008, 0, 3.21, 2.238, 0.915);
  const stamp = group(scene, 8.826, 0, 2.631);
  drum(stamp, k.inner, 0, 0.203, 0, 0.715, 0.331, "y");
  drum(stamp, k.brushed, 0, 0.368, 0, 0.671, 0.154, "y");
  drum(stamp, wood, 0, 0.941, 0, 0.151, 1.043, "y", 32, 0.37);
  oval(stamp, wood, 0, 1.602, 0, 0.41, 0.576, 0.41);
  shade(stamp, 0, 0.005, 0, 1.882, 1.413);
  const corner = group(scene, -13.781, -2.8, 13.662);
  corner.scale.setScalar(1.576);
  blossoms(corner, k, 3.154, 221, 90);
  weld(corner);
  return {
    bag: mailbag(scene, k),
    wood,
    mask,
    view,
    veil,
    table,
    chair,
    building,
    cabinets,
    bundle,
    stamp,
    corner,
  };
}
