import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { inspect } from "../../src/workers/sfnt";
import { selection } from "../../src/lib/font-model";

const letter = "见字如面\nDear June,";
async function ready(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("#office")).toHaveAttribute("data-app-ready", "true", { timeout: 23000 });
}
async function drop(page: Page, name: string, bytes: Buffer) {
  const data = await page.evaluateHandle(
    ({ name, base64 }) => {
      const d = new DataTransfer();
      d.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], name));
      return d;
    },
    { name, base64: bytes.toString("base64") },
  );
  await page.locator("main").dispatchEvent("drop", { dataTransfer: data });
  await data.dispose();
}
for (const [width, height] of [
  [1440, 810],
  [960, 720],
  [390, 844],
]) {
  test("首页物件拾取、输入、字带、实体拨杆和取件 " + width, async ({ browser, baseURL }) => {
    const phone = width === 390;
    const context = await browser.newContext({
      baseURL,
      viewport: { width, height },
      isMobile: phone,
      hasTouch: phone,
      deviceScaleFactor: phone ? 2 : 1,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();
    const bad: string[] = [];
    context.on("request", (r) => {
      if (
        /^https?:/.test(r.url()) &&
        (r.method() !== "GET" || new URL(r.url()).origin !== new URL(baseURL!).origin)
      )
        bad.push(r.url());
    });
    page.on("pageerror", (e) => bad.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") bad.push(m.text());
    });
    const office = page.locator("#office"),
      edit = page.locator("#edit");
    const point = (x: number, y: number, u: number, v: number): [number, number] =>
      phone
        ? [u, v]
        : [Math.round((x * width) / 1440), Math.round(height / 2 + ((y - 405) * width) / 1440)];
    const click = async (x: number, y: number, u: number, v: number) => {
      const [a, b] = point(x, y, u, v);
      if (phone) await page.touchscreen.tap(a, b);
      else await page.mouse.click(a, b);
    };
    try {
      await ready(page);
      await expect(office).toHaveAttribute("data-mode", "scene");
      await expect(page.locator("canvas")).toHaveAttribute("data-ready", "true");
      await expect(edit).toHaveValue(letter);
      await click(720, 336, 174, 385);
      await expect(office).toHaveAttribute("data-view", "desk");
      await page.waitForTimeout(1380);
      await click(1121, 343, 338, 275);
      await expect(page.locator("output")).toHaveText("嘎嘎！");
      await click(437, 552, 39, 394);
      await expect(edit).toHaveValue(letter + "q");
      await click(615, 202, 145, 178);
      await expect(edit).toBeFocused();
      if (phone) {
        await page.setViewportSize({ width, height: 480 });
        expect(await page.locator("canvas").evaluate((n) => n.clientHeight)).toBe(height);
      }
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.type("June");
      await page.keyboard.press("Enter");
      const cdp = await context.newCDPSession(page);
      await cdp.send("Input.imeSetComposition", { text: "hai", selectionStart: 3, selectionEnd: 3 });
      await cdp.send("Input.insertText", { text: "海边邮局" });
      await expect(edit).toHaveValue("June\n海边邮局");
      await page.evaluate((str) => navigator.clipboard.writeText(str), letter);
      if (phone) {
        await page.getByRole("button", { name: "全选" }).tap();
        await page.getByRole("button", { name: "粘贴" }).tap();
        await expect(edit).toHaveValue(letter);
        await page.getByRole("button", { name: "完成" }).tap();
        await page.setViewportSize({ width, height });
      } else {
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.press("ControlOrMeta+v");
        await expect(edit).toHaveValue(letter);
        await page.keyboard.press("Escape");
      }
      await page.waitForTimeout(250);
      for (const [x, y, u, v, ribbon] of [
        [65, 588, 91, 614, 0],
        [259, 580, 294, 611, 2],
        [162, 547, 196, 565, 1],
      ]) {
        await click(x, y, u, v);
        await expect(office).toHaveAttribute("data-ribbon", String(ribbon));
        await expect(office).toHaveAttribute("data-stage", "idle");
      }
      await click(1075, 409, 324, 316);
      await expect(office).toHaveAttribute("data-format", "woff");
      await click(1134, 409, 346, 315);
      await expect(office).toHaveAttribute("data-format", "ttf");
      if (phone) await click(0, 0, 365, 385);
      else {
        const [x, y] = point(1235, 552, 0, 0);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + 68, { steps: 6 });
        await page.mouse.up();
      }
      await expect(office).toHaveAttribute("data-stage", "done", { timeout: 12000 });
      await page.waitForTimeout(1270);
      await click(1050, 266, 319, 224);
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toContain("Harbor-subset.ttf");
      const [download] = await Promise.all([page.waitForEvent("download"), click(865, 271, 242, 226)]);
      const bytes = Uint8Array.from(await readFile(await download.path()));
      expect(inspect(bytes.buffer).info.points).toEqual(
        Uint32Array.from(
          selection(letter, [])
            .chars.map((c) => c.codePointAt(0)!)
            .sort((a, b) => a - b),
        ),
      );
      await page.locator("#latch").click();
      await expect(page.locator(".preview-text")).toHaveCount(2);
      await page.keyboard.press("Escape");
      await page.locator("[data-key=reset]").click();
      await expect(page.locator("#ticket")).toHaveCount(0);
      await expect(office).toHaveAttribute("data-format", "woff2");
      await page.locator("[data-key=view]").click();
      await expect(office).toHaveAttribute("data-view", "room");
      expect(bad).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test("键盘直达近景、失效和 WebGL 丢失后的恢复", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page, "/?view=desk");
  await expect(page.locator("main")).toHaveAttribute("data-view", "desk");
  await page.locator("#sound").press("Enter");
  await expect(page.locator("#sound")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#knob").press("ArrowUp");
  await page.locator("#edit").press("Control+Enter");
  await expect(page.locator("#ticket")).toBeVisible();
  const got = page.waitForEvent("download");
  await page.locator("#ticket").press("Enter");
  expect((await got).suggestedFilename()).toBe("Harbor-subset.woff");
  await page.locator("canvas").evaluate((el) => el.dispatchEvent(new Event("webglcontextlost")));
  await expect(page.locator("#office")).toHaveAttribute("data-mode", "basic");
  await expect(page.locator("#ticket")).toBeVisible();
  await page.locator("#edit").fill("new");
  await expect(page.locator("#ticket")).toHaveCount(0);
  await page.locator(".mode").click();
  await expect(page.locator("canvas")).toHaveAttribute("data-ready", "true");
  await expect(page.locator("#edit")).toHaveValue("new");
});
test("拖放、超长全文、异步取消、非法编码与大小", async ({ page }) => {
  await ready(page, "/?mode=basic");
  await drop(page, "NotoLatin.ttf", await readFile("tests/fixtures/NotoLatin.ttf"));
  await expect(page.locator("#fontName")).toHaveText("NotoLatin.ttf");
  await drop(page, "bad.txt", Buffer.from([255, 255]));
  await expect(page.locator("dialog")).toContainText("UTF-8 编码");
  await page.keyboard.press("Escape");
  await drop(page, "big.txt", Buffer.alloc(2097153, 97));
  await expect(page.locator("dialog")).toContainText("2 MB");
  await page.keyboard.press("Escape");
  const message = "abc".repeat(50000) + "XYZ";
  await drop(page, "message.json", Buffer.from(JSON.stringify({ nested: [null, message] })));
  await page.getByText("替换原文").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#edit")).toHaveValue(message);
  await expect(page.locator(".status")).toHaveAccessibleName("缺字检查 6/6");
  await page.locator(".levels button").first().click();
  await page.locator("#start").click();
  await expect(page.locator("#ticket")).toBeVisible();
  const d = page.waitForEvent("download");
  await page.locator("#ticket").click();
  const bytes = Uint8Array.from(await readFile(await (await d).path()));
  expect(Array.from(inspect(bytes.buffer).info.points)).toEqual([88, 89, 90, 97, 98, 99]);
  await page.locator("#start").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#ticket")).toHaveCount(0);
});
test("WebGL 被禁用时选择字体、压缩、下载", async ({ page }) => {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        return type === "webgl2" ? null : Reflect.apply(context, this, [type, ...args]);
      },
    });
  });
  await ready(page);
  await expect(page.locator("#office")).toHaveAttribute("data-mode", "basic");
  await page.locator("#font-file").setInputFiles("tests/fixtures/NotoLatin.ttf");
  await expect(page.locator("#fontName")).toHaveText("NotoLatin.ttf");
  await page.locator("#edit").fill("ABC");
  await page.locator("#start").click();
  const dl = page.waitForEvent("download");
  await page.locator("#ticket").click();
  expect((await dl).suggestedFilename()).toBe("NotoLatin-subset.woff2");
});

test("全景物件进入文案和缺字检查，处理导入、返回与损坏文件", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 810 });
  await ready(page);
  await page.waitForSelector("canvas[data-ready=true]");
  await page.mouse.click(973, 495);
  await expect(page.locator("dialog .letter-text")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.click(1081, 492);
  await expect(page.locator("dialog")).toContainText("原字体覆盖");
  await page.keyboard.press("Escape");
  await page.mouse.click(1390, 592);
  await expect(page.locator("output")).toContainText("两封信");
  await drop(page, "test.txt", Buffer.from("A见A"));
  await page.getByText("替换原文").click();
  await page.locator(".tabs button").nth(1).click();
  await page.locator(".tabs button").first().click();
  await expect(page.locator(".letter-text")).toHaveValue("A见A");
  await expect(page.getByText("替换原文")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await drop(page, "corrupt.ttf", Buffer.from([0, 1, 2, 3, 4]));
  await expect(page.locator("main").getByRole("alert")).toContainText("字体");
  await expect(page.locator("#ticket")).toHaveCount(0);
  await page.locator("#latch").click();
  await expect(page.locator("dialog")).toContainText("选择本机字体");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "恢复示例" }).click();
  await expect(page.locator("#edit")).toHaveValue("A见A");
  await expect(page.locator("#fontName")).toHaveText("Harbor.woff2");
  await page.locator("#start").click();
  await expect(page.locator("#ticket")).toBeVisible();
});

test("长文件名和回执不会遮住窄屏控制，切换语言仍可操作", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page, "/?view=desk");
  await page.locator("#font-file").setInputFiles({
    name: "浏览器测试特别长的文件名".repeat(4) + ".ttf",
    mimeType: "font/ttf",
    buffer: await readFile("tests/fixtures/NotoLatin.ttf"),
  });
  await expect(page.locator("#fontName")).toContainText("特别长");
  await page.locator("#edit").fill("ABC");
  await page.locator("#start").click();
  await expect(page.locator("#ticket")).toBeVisible();
  for (const lang of ["zh", "en"]) {
    if (lang === "en") await page.locator("#language").click();
    for (const [width, height] of [
      [320, 674],
      [390, 844],
      [667, 375],
      [930, 550],
      [1024, 600],
      [1170, 650],
      [1280, 720],
      [1440, 810],
    ]) {
      await page.setViewportSize({ width, height });
      const unreachable = await page
        .locator(".brass button,.console button,.filing button")
        .evaluateAll((els) =>
          els
            .filter((el) => {
              const { x, y, width: w, height: h } = el.getBoundingClientRect();
              return (
                w &&
                h &&
                (x < 0 ||
                  x + w > innerWidth ||
                  !el.contains(document.elementFromPoint(x + w / 2, y + h / 2)))
              );
            })
            .map((el) => el.id || el.className),
        );
      expect(unreachable, lang + " " + width).toEqual([]);
    }
  }
});

test("Tab 连续到达编辑、字带、压缩与取件，纯空格文案给出可见字符提示", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  const key = (action: string) => page.keyboard.press(action);
  const edit = page.locator("#edit");
  for (let i = 0; i < 9; i++) await key("Tab");
  await expect(edit).toBeFocused();
  await key("Shift+Tab");
  await expect(page.locator("#latch")).toBeFocused();
  await key("Tab");
  for (const text of [
    "全选",
    "粘贴",
    "完成",
    "打字字带",
    "宋体字带",
    "黑体字带",
    "逗逗小黄鸭",
    "邮包彩蛋",
  ]) {
    await key("Tab");
    await expect(page.getByRole("button", { name: text, exact: true })).toBeFocused();
  }
  for (const selector of [".loaded", "#knob", "#start"]) {
    await key("Tab");
    await expect(page.locator(selector)).toBeFocused();
  }
  await key("Enter");
  await expect(page.locator("#ticket")).toHaveAccessibleName(/下载字体 Harbor-subset.woff2/);
  await key("Tab");
  await expect(page.locator("#ticket")).toBeFocused();
  await edit.fill("   ");
  await key("Control+Enter");
  await expect(page.locator("dialog")).toContainText("没有可见字形");
  await expect(page.locator(".confirm")).toHaveCount(0);
  await expect(page.locator("#ticket")).toHaveCount(0);
});
