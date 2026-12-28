import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { finish } from "./finish";
import { writer } from "./writer";
import { ribbons } from "./ribbons";
import { office } from "./office";
import { stationery, proof, type Letter, type Slip } from "./paper";
import { box, materials, type Control } from "./parts";

type Handler = (id: string, pos?: number) => void;
export async function station(
  canvas: HTMLCanvasElement,
  action: Handler,
  notify: (s: string) => void,
  signal: AbortSignal,
) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) throw Error("webgl");
  const debug = context.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!debug && /swiftshader|llvmpipe/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  if (software) notify("当前使用软件渲染，启用硬件加速可提高流畅度");
  const loader = new T.TextureLoader();
  const [plaque, oak] = await Promise.all([
    fetch("/seaside/script.svg", { signal }).then((r) => r.text()),
    loader.loadAsync("/seaside/oak.jpg"),
  ]);
  if (signal.aborted) {
    oak.dispose();
    signal.throwIfAborted();
  }
  oak.colorSpace = T.SRGBColorSpace;
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 0.75;
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const studio = new RoomEnvironment();
  for (const x of [-6, 7]) {
    const panel = new T.Mesh(
      new T.BoxGeometry(8, 0.46, 1.1),
      new T.MeshBasicMaterial({ color: new T.Color(24, 20, 18) }),
    );
    panel.position.set(x, 7, -9);
    studio.add(panel);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  const env = software ? null : pmrem.fromScene(studio, 0.018);
  studio.dispose();
  pmrem.dispose();
  scene.environment = env?.texture ?? null;
  scene.environmentIntensity = 0.354;
  scene.environmentRotation.y = 0.8;
  const camera = new T.PerspectiveCamera(26, 1, 0.48, 272);
  const finishPass = finish(renderer, camera);
  const sun = new T.DirectionalLight(0xffe3bc, 7.103);
  sun.position.set(-17, 12.26, -17);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -22, right: 22, bottom: -21, top: 21, near: 0.2, far: 68 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.00019;
  sun.shadow.radius = 2.25;
  scene.add(sun, new T.HemisphereLight(0xc4dbff, 0xe49264, software ? 1.12 : 0.475));
  const rim = new T.DirectionalLight(0xe8f9ff, 1.014);
  rim.position.set(-4, 6, 9);
  scene.add(rim);
  const lamp = new T.PointLight(0xffba89, 25, 21);
  lamp.position.set(7, 5.649, 1.447);
  scene.add(lamp);
  const bounce = new T.PointLight(0xffd2a5, 18, 18);
  bounce.position.set(-5, 5, 7);
  scene.add(bounce);
  const kit = materials(),
    buttons = new Map<string, Control>();
  kit.orange = kit.paint(0x86bfa9, 0.236, 0.00081);
  kit.porcelain = kit.paint(0xffefcc, 0.235, 0.002);
  kit.blue = kit.paint(0xd6280d, 0.189, 0.004);
  const room = office(scene, kit, oak, software);
  const machine = writer(scene, kit, buttons, plaque);
  const letter = stationery(machine.root, kit);
  const receipt = proof(machine.root, kit);
  const drawer = ribbons(scene, kit);
  const ledge = box(scene, room.wood, 0, -0.72, 3.52, 30, 3.39, 1.89, 0.18);
  const tray = box(scene, room.wood, 0, -2.9, 9.36, 20, 0.7, 11.11, 0.18);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = motion.matches,
    english = false;
  motion.addEventListener(
    "change",
    () => {
      reduced = motion.matches;
      wake();
    },
    { signal },
  );
  room.bundle.userData.action = "rules";
  room.stamp.userData.action = "check";
  room.bag.userData.action = "pair";
  // 点前景邮包，两封相配的信从邮包里飞向信束。
  const letters = [-1, 1].map(() => {
    const env = new T.Group();
    box(env, kit.porcelain, 0, 0, 0, 2.28, 1.42, 0.07, 0.032);
    for (const sign of [-1, 1])
      box(env, kit.gold, sign * 0.543, 0.307, 0.045, 1.336, 0.023, 0.018).rotation.z = sign * 0.581;
    box(env, kit.blue, 0.796, 0.393, 0.06, 0.354, 0.398, 0.038, 0.035);
    scene.add(env);
    env.visible = false;
    return env;
  });
  let pairedAt = -10;
  const ray = new T.Raycaster(),
    pointer = new T.Vector2(),
    look = new T.Vector2();
  const now = () => performance.now() * 0.001;
  const parent = canvas.parentElement!;
  const targets = [
    ...Array.from(buttons.values(), (v) => v.root),
    machine.duck,
    machine.base,
    machine.pin,
    ...machine.switches,
    letter.page,
    drawer.root,
    receipt.receipt,
    room.bundle,
    room.stamp,
  ];
  const formats = ["woff2", "woff", "ttf"];
  const ease = T.MathUtils.smootherstep,
    mix = T.MathUtils.lerp,
    limit = T.MathUtils.clamp;
  // 减少动效时，弹窗内的修改也要在恢复绘制后更新到纸面。
  let dirty = true;
  let changedUntil = 0;
  function wake() {
    dirty = true;
    changedUntil = now() + 0.45;
  }
  function language(en: boolean) {
    english = en;
    scene.traverse((n) => n.userData.language?.(en));
    wake();
  }
  let w = 0,
    h = 0,
    portrait = false,
    quick = software;
  let close = false,
    transition = -10,
    amount = 0,
    origin = 0,
    lean = 0,
    leanY = 0,
    edit = false;
  let marked = false,
    printed: Slip | undefined,
    letterData: Letter | undefined;
  let selecting = false,
    drag = "",
    x0 = 0,
    y0 = 0,
    lever = 0,
    slide = 0,
    slot = 0,
    reel = 1;
  let stampedAt = -10,
    pressedAt = -10,
    duckAt = -10,
    typedAt = -10,
    roll = 0,
    bar = 0,
    tearing = -10;
  function enter(next = true) {
    if (close === next) return;
    wake();
    origin = amount;
    close = next;
    transition = now();
    parent.dataset.view = close ? "desk" : "room";
    look.set(0, 0);
  }
  parent.dataset.view = "room";
  function resize() {
    wake();
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    portrait = w / h < 0.87;
    parent.dataset.layout = portrait ? "phone" : "desktop";
    if (letterData) letter.paint(letterData, portrait, !!printed);
    if (!w || !h) return;
    camera.aspect = w / h;
    renderer.setPixelRatio(
      software
        ? Math.min(0.68, Math.sqrt(300000 / (w * h)))
        : quick
          ? 0.86
          : Math.min(Math.max(devicePixelRatio, 1.525), 2.35, Math.sqrt(3200000 / (w * h))),
    );
    renderer.setSize(w, h, false);
    renderer.shadowMap.needsUpdate = true;
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const opts = { signal };
  if (software) {
    // 软件光栅器上保留实体模型与拾取，减少每个像素的运算。
    const basic = new Map<T.MeshStandardMaterial, T.MeshLambertMaterial>();
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshStandardMaterial)) return;
      const m = obj.material;
      if (!basic.has(m)) {
        basic.set(
          m,
          new T.MeshLambertMaterial({ color: m.color, map: m.map, alphaTest: m.alphaTest, side: m.side }),
        );
        m.dispose();
      }
      obj.material = basic.get(m);
    });
  }
  function pick(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / w) * 2 - 1, 1 - ((e.clientY - r.top) / h) * 2);
    ray.setFromCamera(pointer, camera);
    const hit = ray
      .intersectObjects(
        close ? targets : [machine.root, drawer.root, room.bundle, room.stamp, room.bag],
        true,
      )
      .find((i) => {
        let p: T.Object3D | null = i.object;
        while (p) {
          if (!p.visible) return false;
          p = p.parent;
        }
        return true;
      });
    if (!hit) return;
    let el: T.Object3D | null = hit.object;
    while (el && !el.userData.action) el = el.parent;
    let id = el?.userData.action as string;
    if (!close && !["duck", "rules", "check", "pair"].includes(id)) id = "enter";
    return { id, uv: hit.uv };
  }
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!e.isPrimary) return;
      if (drag) wake();
      if (drag === "compress") {
        lever = limit((e.clientY - y0) / (0.126 * h), 0, 1);
        return;
      }
      if (drag === "pin") {
        slide = limit(slot + (e.clientX - x0) / (portrait ? w * 0.066 : w * 0.036), 0, 2);
        return;
      }
      const hit = pick(e);
      if (selecting) {
        if (hit?.id === "edit" && hit.uv) action("range", letter.caret(hit.uv));
        return;
      }
      if (e.pointerType === "mouse") look.copy(pointer);
      canvas.style.cursor =
        hit?.id === "edit"
          ? "text"
          : hit?.id === "compress" || hit?.id === "pin"
            ? "grab"
            : hit
              ? "pointer"
              : "default";
      const tip: Record<string, string> = {
        pair: "邮包彩蛋",
        rules: "文案与规则",
        check: "缺字检查",
        enter: "走近打字机",
        file: "导入本机字体",
        song: "宋体字带",
        latin: "打字字带",
        bold: "黑体字带",
        edit: "编辑信纸",
        compress: "向下拉动或点击压缩",
        ticket: "取回执并下载字体",
        css: "复制 CSS",
        duck: "逗逗小鸭",
        pin: "拖动切换格式",
      };
      canvas.title = hit
        ? english
          ? (
              {
                rules: "Text & rules",
                check: "Coverage",
                compress: "Pull down or click to compress",
                enter: "Go to desk",
                file: "Load font",
                edit: "Edit letter",
                ticket: "Download",
                pin: "Format",
              } as Record<string, string>
            )[hit.id] || hit.id
          : tip[hit.id] || ""
        : "";
    },
    opts,
  );
  canvas.addEventListener("pointerleave", () => look.set(0, 0), opts);
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button || !e.isPrimary) return;
      e.preventDefault();
      const hit = pick(e);
      if (!hit) {
        action("blur");
        return;
      }
      const { id, uv } = hit;
      if (id === "enter") {
        if (!close) action("enter");
        else action("blur");
        return;
      }
      if (id === "pin" || id === "compress" || id === "ticket") {
        canvas.setPointerCapture(e.pointerId);
        drag = id;
        x0 = e.clientX;
        y0 = e.clientY;
        canvas.style.cursor = "grabbing";
        return;
      }
      if (id === "edit") {
        selecting = true;
        canvas.setPointerCapture(e.pointerId);
      }
      action(id, id === "edit" && uv ? letter.caret(uv) : undefined);
    },
    opts,
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (!e.isPrimary) return;
      selecting = false;
      if (drag === "pin")
        action(formats[Math.abs(x0 - e.clientX) < 4 ? (slot + 1) % 3 : Math.round(slide)]);
      if (drag === "compress" && e.clientY > y0 - 11) action("compress");
      if (drag === "ticket" && e.clientY > y0 - 10) action("ticket");
      wake();
      drag = "";
      slide = slot;
      lever = 0;
    },
    opts,
  );
  canvas.addEventListener(
    "pointercancel",
    () => {
      wake();
      drag = "";
      selecting = false;
      lever = 0;
      slide = slot;
    },
    opts,
  );
  function press(id: string) {
    wake();
    if (reduced) return;
    const t = now(),
      a = buttons.get(id);
    if (a) a.pressed = t;
    if (id === "duck") duckAt = t;
    if (id === "pair") pairedAt = t;
    if (id === "compress") pressedAt = t;
    if (id === "type" || id === "Enter" || id === "Backspace" || id.length === 1) {
      typedAt = t;
      bar = 17 + Math.floor(Math.random() * 15);
      roll += id === "Enter" ? 0.53 : 0.019;
    }
  }
  function print(data: Slip) {
    wake();
    tearing = -10;
    printed = data.printed ? data : undefined;
    receipt.receipt.visible = !!printed;
    if (printed) {
      marked = false;
      stampedAt = now() - (reduced ? 1.7 : 0);
      receipt.draw(printed, false);
    }
    if (letterData) letter.paint(letterData, portrait, !!printed);
    renderer.shadowMap.needsUpdate = true;
  }
  function tear() {
    if (!reduced) tearing = now();
  }
  function select(format: string) {
    wake();
    slot = formats.indexOf(format);
    slide = slot;
    parent.dataset.format = format;
  }
  function ribbon(n: number) {
    wake();
    reel = n;
    parent.dataset.ribbon = String(n);
    renderer.shadowMap.needsUpdate = true;
  }
  function write(data: Letter) {
    wake();
    letterData = data;
    edit = data.focus;

    letter.paint(data, portrait, !!printed);
  }
  let frame = 0,
    frames = 0,
    start = now(),
    last = 0;
  const anchor = new T.Vector3();
  function draw() {
    frame = requestAnimationFrame(draw);
    const t = now(),
      move = reduced ? 0 : 1;
    const anim =
      t - pairedAt < 1.49 ||
      t - transition < 1.66 ||
      t - stampedAt < 1.63 ||
      t - typedAt < 0.428 ||
      t - pressedAt < 0.91 ||
      t - duckAt < 1.22 ||
      t - tearing < 0.611 ||
      drag;
    if (document.hidden || !w || !h || parent.dataset.paused === "true") return;
    if (reduced && !dirty && !drag) return;
    const fps = software ? 5 : anim ? (quick ? 22 : 60) : t < changedUntil ? 30 : quick ? 8 : 14;
    if (t - last < 1 / fps - 0.001) return;
    const f = reduced ? 1 : 1 - Math.exp(-Math.min(t - last, 0.133) * 10);
    last = t;
    dirty = false;
    if (!quick && frames >= 14 && frames < 32 && (t - start) / (frames - 2) > 0.183 && !document.hidden) {
      quick = true;
      resize();
      notify("已降低画质，可开启硬件加速提高流畅度");
    }
    if (frames === 2) start = t;
    frames++;
    const prev = amount;
    amount = reduced ? Number(close) : mix(origin, close ? 1 : 0, ease(t - transition, 0, 1.226));
    const r = amount;
    const dist = portrait ? mix(42, 33, r) : mix(42, 28, r);
    const far = portrait ? Math.max(34.7, (16.1 * h) / w) : Math.max(22.43, (39.8 * h) / w);
    const near = portrait ? Math.max(20.62, (9.51 * h) / w) : Math.max(8.575, (15.211 * h) / w);
    const span = mix(far, near, r);
    const angle = portrait ? mix(0.221, 0.342, r) : mix(0.181, 0.248, r);
    const cx = portrait ? mix(-1.163, 0, r) : mix(-0.818, -0.657, r);
    const cy = portrait ? mix(2.89, 0.016, r) : mix(2.761, 2.471, r);
    lean += (look.x * move - lean) * f;
    leanY += (look.y * move - leanY) * f;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(span / (dist * 2)));
    camera.updateProjectionMatrix();
    camera.position.set(
      cx + mix(-3.833, 0, r) + lean * mix(0.761, 0.285, r),
      cy + Math.sin(angle) * dist + leanY * 0.26,
      Math.cos(angle) * dist,
    );
    camera.lookAt(cx, cy, 0);
    machine.root.position.set(0, portrait ? -0.641 * r : 0, portrait ? -0.42 * r : 0.156);
    machine.root.rotation.y = mix(0.055, 0, r);
    machine.root.scale.set(1.036, portrait ? 1 + 0.313 * r : 1, 1);
    letter.page.scale.y = portrait ? 1.24 : 1;
    drawer.root.position.set(
      portrait ? mix(-5.978, 0, r) : mix(-6.652, -5.966, r),
      portrait ? -3.35 * r + 1.843 * Math.sin(r * Math.PI) : 0,
      portrait ? mix(2.79, 7.57, 1 - (1 - r) ** 2) : mix(2.578, 2.231, r),
    );
    drawer.root.scale.setScalar(portrait ? mix(0.921, 2.053, r) : 1);
    room.table.position.y = portrait ? -0.641 * r : 0;
    room.table.position.z = portrait ? -2.56 * r : 0;
    room.chair.position.y = -3.314 - (portrait ? 11 * r : 0);
    room.table.rotation.y = mix(0.131, 0.064, r);
    ledge.visible = tray.visible = portrait && r > 0.01;
    ledge.position.y = -0.641 * r - 1.695;
    tray.position.y = -3.35 * r - 0.35 - 5 * (1 - r);
    room.bag.visible = room.corner.visible = !portrait;
    room.bundle.position.y = room.stamp.position.y = room.table.position.y;
    room.building.position.x = portrait ? mix(7.255, 10.28, r) : 0;
    room.cabinets.position.x = portrait ? 2.459 : 0;
    room.veil.root.position.set(portrait ? mix(-11.5, -7.52, r) : mix(-17.35, -9.926, r), 6.352, -6.196);
    room.veil.root.scale.y = portrait ? 1.863 : 1.091;
    room.veil.time.value = t * move;
    const coast = room.view;
    coast.clock.value = t * move;
    coast.birds.position.x = -6.442 + Math.sin(t * 0.242) * 0.936 * move;
    coast.root.position.set(
      portrait ? mix(5.963, 4.697, r) : mix(-15.056, -17.123, r),
      portrait ? mix(-1.409, -1.94, r) : mix(-0.741, -10.891, r),
      -93,
    );
    const islandScale = portrait ? mix(1.159, 0.905, r) : mix(1.136, 0.633, r);
    coast.root.scale.set(islandScale, islandScale, 0.918);
    if (prev !== r && (r === 0 || r === 1 || frames % 3 === 0)) renderer.shadowMap.needsUpdate = true;
    for (const { root, x, y, z, pressed } of buttons.values()) {
      const a = Math.sin(Math.PI * limit((t - pressed) / 0.19, 0, 1));
      root.position.set(x, y - a * 0.099, z - a * 0.061);
    }
    machine.pin.position.x += ((slide - 1) * 0.553 - machine.pin.position.x) * f;
    machine.lever.rotation.y = portrait ? -0.072 : 0.301;
    machine.lever.rotation.x =
      0.753 +
      0.896 * (drag === "compress" ? lever : Math.sin(Math.PI * limit((t - pressedAt) / 0.541, 0, 1)));
    machine.knob.rotation.x = 1.063 - machine.lever.rotation.x;
    machine.knob.rotation.y = portrait ? 0.154 : -0.249;
    machine.roller.rotation.x += (roll - machine.roller.rotation.x) * f;
    const strike = Math.sin(Math.PI * limit((t - typedAt) / 0.193, 0, 1));
    letter.page.position.y = (portrait ? -0.728 : 0) + strike * 0.027;
    machine.bars.forEach((b, i) => (b.rotation.x = i === bar ? strike * 1.085 : 0));
    const age = limit(t - duckAt, 0, 1),
      hop = Math.sin(age * Math.PI);
    machine.duck.position.y = 2.973 + 0.74 * hop;
    machine.duck.rotation.set(-0.059, -0.224 + Math.PI * 2 * ease(age, 0, 1), 0.13 * hop);
    for (let i = 0; i < 3; i++) {
      const spool = drawer.reels[i],
        active = i === reel;
      spool.position.y += ((active ? 1.183 : 0.904) - spool.position.y) * f;
      spool.rotation.x += ((active ? -0.091 : 0.105) - spool.rotation.x) * f;
    }
    const fly = ease(t - pairedAt, 0, 1.36);
    letters.forEach((mail, i) => {
      mail.visible = fly < 1 && !reduced;
      const arc = Math.sin(fly * Math.PI);
      const side = i ? 1 : -1;
      mail.position.set(
        mix(close ? 3.53 : 11.54, close ? 1.67 : 6.53, fly) + side * arc * 1.26,
        mix(2.44, 1.14, fly) + arc * 3.48,
        mix(close ? 4.75 : 13.15, 1.06, fly),
      );
      mail.rotation.set(-1.52 * fly, 0.32 * arc, 0.39 * side * arc);
      mail.scale.setScalar((close ? 0.47 : 1) * Math.min(1, arc * 3));
    });
    if (printed) {
      const a = t - stampedAt,
        down = ease(a, 0.209, 0.478) - ease(a, 0.566, 1.097);
      const gone = tearing > 0 ? ease(t - tearing, 0, 0.465) : 0;
      receipt.receipt.visible = gone < 1;
      receipt.receipt.position.set(
        1.82 + 0.7 * gone,
        4.223 + (portrait ? 0.279 : 0) - 0.875 * (1 - ease(a, 0, 0.293)) + 2.234 * gone,
        -1.612 + 0.391 * gone,
      );
      receipt.receipt.rotation.z = 0.052 - 0.26 * gone;
      receipt.receipt.scale.setScalar(portrait ? 1.107 : 1);
      receipt.stamp.visible = a < 1.088;
      receipt.stamp.position.set(
        0.91 + 2.914 * (1 - down),
        0.48 + 1.93 * (1 - down),
        0.112 + 2.31 * (1 - down),
      );
      if (a > 0.451 && !marked) {
        marked = true;
        receipt.draw(printed, true);
      }
      if (gone >= 1 && t - tearing > 0.64) {
        tearing = -10;
        wake();
      }
      if (a < 1.24 || gone) renderer.shadowMap.needsUpdate = true;
    }
    finishPass.render(scene, quick, r);
    if (frames === 1) canvas.dataset.ready = "true";
    if (edit) {
      anchor.set(-1.818, 4.186, -2.18).applyMatrix4(machine.root.matrixWorld).project(camera);
      parent.style.setProperty("--input-x", (anchor.x + 1) * 50 + "%");
      parent.style.setProperty("--input-y", (1 - anchor.y) * 50 + "%");
    }
  }
  frame = requestAnimationFrame(draw);
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      const materials = new Set<T.Material>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Sprite) {
          o.geometry.dispose();
          materials.add(o.material);
          if (o.customDepthMaterial) materials.add(o.customDepthMaterial);
        }
      });
      materials.forEach((m) => {
        Object.values(m).forEach((v) => {
          if (v instanceof T.Texture) v.dispose();
        });
        m.dispose();
      });
      room.mask.dispose();
      kit.grain.dispose();
      oak.dispose();
      sun.shadow.dispose();
      env?.dispose();
      finishPass.dispose();
      renderer.dispose();
    },
    { once: true },
  );
  return {
    press,
    print,
    tear,
    select,
    write,
    software,
    language,
    symbols: machine.symbols,
    enter,
    ribbon,
  };
}
