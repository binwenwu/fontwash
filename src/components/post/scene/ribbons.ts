import * as T from "three";
import { group, box, drum, plate, rounded, shade, tube, label, metal, texture, type Kit } from "./parts";

export function ribbons(scene: T.Scene, k: Kit) {
  const root = group(scene);
  const body = group(root);
  const finish = k.paint(0x699787, 0.319, 0.006);
  box(body, k.inner, 0, 0.089, 0, 2.845, 0.168, 2.653, 0.06);
  box(body, finish, 0, 0.19, 0, 2.956, 0.205, 2.732, 0.075);
  for (const s of [-1, 1]) {
    box(body, finish, s * 1.444, 0.582, 0, 0.092, 1.074, 2.788, 0.045);
    box(body, finish, 0, 0.586, s * 1.348, 2.961, 1.097, 0.111, 0.047);
    box(body, k.brushed, s * 1.414, 1.086, 0, 0.038, 0.038, 2.647, 0.014);
  }
  body.userData.action = "file";
  const badge = group(body, 0, 0.803, 1.405);
  plate(badge, k.chrome, rounded(1.512, 0.359, 0.061), 0.026, 0.015);
  plate(badge, k.milky, rounded(1.473, 0.332, 0.061), 0.025, 0.016, 0, 0, 0.033);
  label(badge, "换字体", "#2b2015", 0, 0, 0.079, 1.056, 0.347, "900 96px PingFang SC, sans-serif");
  for (const s of [-1, 1]) drum(badge, k.brushed, s * 0.64, 0, 0.076, 0.05, 0.024, "z");
  tube(
    body,
    k.chrome,
    [
      [-0.516, 0.412, 1.371],
      [-0.511, 0.411, 1.571],
      [-0.395, 0.411, 1.663],
      [0.394, 0.411, 1.663],
      [0.503, 0.411, 1.571],
      [0.506, 0.411, 1.371],
    ],
    0.087,
    36,
    16,
  );
  const weave = texture(256, 256, (c) => {
    c.fillStyle = "#eee";
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 3) {
      c.fillStyle = "#0003";
      c.fillRect(i, 0, 1, 256);
      c.fillRect(0, i, 256, 1);
      c.fillStyle = "#fff6";
      c.fillRect(0, i + 1, 256, 1);
    }
  });
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.repeat.set(5, 1);
  const reels = ["Aa", "宋", "黑"].map((name, i) => {
    const reel = group(root, (i - 1) * 0.918, 1.064, 0);
    const cloth = metal([0x087e8f, 0xda2916, 0x152e68][i], 0.689, 0.083);
    cloth.map = weave;
    cloth.bumpMap = weave;
    cloth.bumpScale = 0.04;
    drum(reel, cloth, 0, 0, 0, 1.045, 0.664, "x", 72);
    for (const s of [-1, 1]) {
      drum(reel, k.inner, s * 0.367, 0, 0, 1.11, 0.066, "x", 72);
      drum(reel, k.brushed, s * 0.402, 0, 0, 1.094, 0.023, "x", 72);
      drum(reel, k.black, s * 0.418, 0, 0, 1.066, 0.021, "x", 72);
      drum(reel, k.chrome, s * 0.444, 0, 0, 0.214, 0.052);
    }
    const mark = group(reel, 0, 0.616, 0.851, -0.606);
    plate(mark, k.gold, rounded(0.523, 0.381, 0.041), 0.034, 0.022);
    plate(mark, k.cream, rounded(0.501, 0.357, 0.042), 0.022, 0.015, 0, 0, 0.044);
    label(mark, name, "#291908", 0, 0, 0.086, 0.487, 0.356, "bold 96px Georgia, PingFang SC, sans-serif");
    reel.userData.action = ["latin", "song", "bold"][i];
    return reel;
  });
  shade(root, 0, 0.006, 0, 3.233, 3.045, 0.919);
  return { root, reels, body };
}
