import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { sample, selection, extractText, cssFor, outputName } from "../../src/lib/font-model";
import { inspect, verify } from "../../src/workers/sfnt";

const greeting = "见字如面\nDear June,";
const latin = "tests/fixtures/NotoLatin.ttf",
  cff = "tests/fixtures/NotoCJK.woff2";
async function ready(page: Page) {
  await page.goto("/?mode=basic");
  await expect(page.locator("main")).toHaveAttribute("data-app-ready", "true");
}
async function load(page: Page, path: string) {
  await page.locator("#font-file").setInputFiles(path);
  await expect(page.locator("#fontName")).toHaveText(path.split("/").at(-1)!);
  await expect(page.locator("main")).toHaveAttribute("data-app-ready", "true");
}

test("码点选取、标点净增、嵌套 JSON、命名和 CSS", () => {
  const base = selection(sample + sample, []);
  expect(base.chars).toHaveLength(15);
  expect(selection("𠂇𠂇𠮷😀风风éé\t\n ", []).chars).toHaveLength(8);
  const all = selection("1A，", ["latin", "numbers", "cjkPunctuation", "symbols"]);
  expect(all.gains.latin).toBe(51);
  expect(all.gains.numbers).toBe(9);
  expect(all.added).toBe(all.chars.length - 3);
  for (const c of "。！？，：“”") expect(all.chars).toContain(c);
  const raw = new TextEncoder().encode('{"key":[{"ignore":23,"other":"a"},"b",true,null]}');
  expect(extractText("test.json", raw.buffer)).toBe("a\nb");
  expect(() => extractText("test.json", raw.slice(2).buffer)).toThrow("json");
  const name = outputName("私 有#.woff2", "ttf");
  expect(cssFor(name, "ttf", "100 900")).toContain(encodeURIComponent(name) + '") format("truetype")');
});
test("独立读回发现度量或映射损坏时拒绝产物", async () => {
  const bytes = Uint8Array.from(await readFile(latin));
  const source = inspect(bytes.buffer);
  expect(source.info.axes.length).toBeGreaterThan(0);
  expect(() => verify(source, inspect(bytes.slice().buffer), [0x98ce])).toThrow("lost");
  const damaged = inspect(bytes.slice().buffer);
  expect(() => verify(source, { ...damaged, advance: () => 65474 }, [65])).toThrow("layout");
  expect(() => inspect(new ArrayBuffer(9))).toThrow();
});

test("基础模式支持键盘、窄屏和语言记忆", async ({ page }) => {
  await ready(page);
  await page.locator("#language").click();
  await expect(page.getByLabel("Text to keep")).toHaveValue(greeting);
  await page.reload();
  await expect(page.getByLabel("Text to keep")).toBeVisible();
  await page.locator("#language").click();
  for (const [width, height] of [
    [2560, 1440],
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [834, 1194],
    [800, 600],
    [390, 844],
    [375, 667],
    [320, 568],
    [844, 390],
    [1024, 500],
    [360, 360],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator("#edit").scrollIntoViewIfNeeded();
    await expect(page.locator("#edit")).toBeInViewport();
    await page.locator("#start").scrollIntoViewIfNeeded();
    await expect(page.locator("#start")).toBeInViewport({ ratio: 0.95 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator("#knob").press("ArrowUp");
  await expect(page.locator("#knob")).toHaveAttribute("aria-valuetext", "WOFF");
  await page.locator("#knob").press("End");
  await expect(page.locator("#knob")).toHaveAttribute("aria-valuetext", "WOFF2");
  await page.locator(".plate").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".plate")).toBeFocused();
});

for (const width of [1440, 390, 320]) {
  test("文案、规则、预览、命名、复制、重复下载及失效 " + width, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : width === 390 ? 844 : 568 });
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(page);
    await load(page, latin);
    await expect(page.locator("#edit")).toHaveValue("");
    await page.locator(".import-tab").click();
    const upload = (name: string, text: string) =>
      page.locator("#text-file").setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
    await upload("oops.json", "{");
    await expect(page.getByText(/JSON 格式有误/)).toBeVisible();
    await upload("copy.json", JSON.stringify({ hidden: [true, 52, { title: "office AV" }, "ffi"] }));
    await page.getByText("替换原文").click();
    await upload("add.txt", "é é");
    await page.getByText("合并到末尾").click();
    await page.getByLabel("数字", { exact: true }).check();
    await page.getByLabel("输出名称").fill("my-small-font.ttf");
    await page.keyboard.press("Escape");
    await expect(page.locator("#edit")).toHaveValue("office AV\nffi\né é");
    await expect(page.locator(".plate small")).toContainText("+10");
    await page.locator("#start").click();
    await expect(page.locator("#ticket")).toBeVisible({ timeout: 15000 });
    await page.locator("#latch").click();
    const sides = page.locator(".preview-text");
    await expect(sides).toHaveCount(2);
    const styles = await sides.evaluateAll((nodes) =>
      nodes.map((n) => [getComputedStyle(n).fontSize, getComputedStyle(n).fontFamily, n.textContent]),
    );
    expect(styles[0][0]).toBe(styles[1][0]);
    expect(styles[0][1]).not.toBe(styles[1][1]);
    expect(styles[0][2]).toBe(styles[1][2]);
    await page.getByLabel("输出名称").fill("final type");
    await page.getByText("复制 CSS").click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toContain('final%20type.woff2") format("woff2")');
    await page.keyboard.press("Escape");
    for (let i = 0; i < 2; i++) {
      const download = page.waitForEvent("download");
      await page.locator("#ticket").click();
      const file = await download;
      expect(file.suggestedFilename()).toBe("final type.woff2");
      expect((await readFile(await file.path())).subarray(0, 4).toString()).toBe("wOF2");
      await expect(page.locator("#ticket")).toHaveClass("show");
    }
    await page.locator(".levels button").first().click();
    await expect(page.locator("#ticket")).toHaveCount(0);
    await page.locator("#start").click();
    await expect(page.locator("#ticket")).toBeVisible();
    await page.locator(".plate").click();
    await page.getByLabel("数字", { exact: true }).uncheck();
    await page.keyboard.press("Escape");
    await expect(page.locator("#ticket")).toHaveCount(0);
    await page.locator("#start").click();
    await expect(page.locator("#ticket")).toBeVisible();
    await page.locator("#edit").fill("fresh");
    await expect(page.locator("#ticket")).toHaveCount(0);
    expect(await page.evaluate(() => document.fonts.size)).toBe(1);
  });
}

test("预检区分全缺、部分缺字、系统补字与确认导出", async ({ page }) => {
  await ready(page);
  await load(page, latin);
  const edit = page.locator("#edit");
  await edit.fill("风吹过山谷");
  await page.locator("#start").click();
  await expect(page.getByText(/原字体覆盖 0/)).toBeVisible();
  await expect(page.locator(".confirm")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await edit.fill("A𠮷风");
  await page.locator("#start").click();
  await page.getByText(/U\+20BB7/).click();
  await expect
    .poll(() =>
      edit.evaluate((n: HTMLTextAreaElement) => n.value.slice(n.selectionStart!, n.selectionEnd!)),
    )
    .toBe("𠮷");
  await page.locator("#start").click();
  await page.locator(".confirm").click();
  await expect(page.locator("#ticket")).toBeVisible();
  await page.locator("#latch").click();
  await expect(page.locator("mark").first()).toHaveText("□□");
  await page.getByLabel(/显示系统补字/).check();
  await expect(page.locator("mark").first()).toHaveText("𠮷风");
});

test("CFF 保留轮廓，拒绝 TTF，输出断网重载", async ({ page, browser }) => {
  await ready(page);
  await load(page, cff);
  await page.locator("#edit").fill(sample);
  await page.locator(".levels button").first().click();
  await expect(page.locator(".notice")).toContainText("CFF");
  await page.locator(".levels button").last().click();
  await page.locator("#start").click();
  await expect(page.locator("#ticket")).toBeVisible();
  const got = page.waitForEvent("download");
  await page.locator("#ticket").click();
  const output = await (await got).path();
  const offline = await browser.newPage({ offline: true });
  await offline.setContent("<input type=file multiple>");
  await offline.locator("input").setInputFiles([cff, output]);
  const metrics = await offline.evaluate(async (text) => {
    const files = document.querySelector("input")!.files!;
    const result = [];
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    for (let i = 0; i < 2; i++) {
      const face = new FontFace("Proof" + i, await files[i].arrayBuffer());
      document.fonts.add(await face.load());
      ctx.font = "100px " + face.family;
      const blank = [];
      for (const c of new Set(text)) {
        ctx.clearRect(0, 0, 300, 150);
        ctx.fillText(c, 10, 110);
        if (!ctx.getImageData(0, 0, 300, 150).data.some((v) => v)) blank.push(c);
      }
      result.push([ctx.measureText(text).width, blank]);
    }
    return result;
  }, sample);
  expect(metrics[0]).toEqual(metrics[1]);
  expect(metrics[0][1]).toEqual([" "]);
  await offline.close();
});

test("异常文件、引擎失败、取消和加载失败不留下载，可重试", async ({ page }) => {
  await ready(page);
  await page
    .locator("#font-file")
    .setInputFiles({ name: "broken.ttf", mimeType: "font/ttf", buffer: Buffer.from("broken") });
  await expect(page.locator(".notice")).toBeVisible();
  await page.getByText("恢复示例").click();
  await expect(page.locator("main")).toHaveAttribute("data-app-ready", "true");
  await page.route("**/woff2.wasm", (route) => route.abort());
  await page.locator("#start").click();
  await expect(page.locator(".notice")).toContainText("引擎");
  await page.unroute("**/woff2.wasm");
  await page.route("**/hb-subset-*.wasm", async (route) => {
    await new Promise((r) => setTimeout(r, 600));
    await route.continue().catch(() => {});
  });
  await page.locator("#start").click();
  await page.locator("#start").click();
  await expect(page.locator("main")).toHaveAttribute("data-busy", "false");
  await page.unroute("**/hb-subset-*.wasm");
  await page.evaluate(() => {
    const original = FontFace.prototype.load;
    FontFace.prototype.load = function () {
      FontFace.prototype.load = original;
      return Promise.reject(new Error("injected"));
    };
  });
  await page.locator("#start").click();
  await expect(page.locator(".notice")).toContainText("阻止下载");
  await expect(page.locator("#ticket")).toHaveCount(0);
  await page.locator("#start").click();
  await expect(page.locator("#ticket")).toBeVisible();
});

test("文件替换中止旧任务，合并文案不带入示例，释放旧字体资源", async ({ page }) => {
  await ready(page);
  await page.locator(".import-tab").click();
  await page
    .locator("#text-file")
    .setInputFiles({ name: "extra.txt", mimeType: "text/plain", buffer: Buffer.from("office AV") });
  await page.getByText("合并到末尾").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#edit")).toHaveValue(greeting + "\noffice AV");
  let unblock!: () => void;
  const pause = new Promise<void>((resolve) => {
    unblock = resolve;
  });
  await page.route("**/hb-subset-*.wasm", async (route) => {
    await pause;
    await route.continue().catch(() => {});
  });
  const started = page.waitForRequest("**/hb-subset-*.wasm");
  await page.locator("#start").click();
  await started;
  await load(page, latin);
  unblock();
  await page.unroute("**/hb-subset-*.wasm");
  await expect(page.locator("#edit")).toHaveValue("office AV");
  await expect(page.locator("#ticket")).toHaveCount(0);
  await expect(page.locator("main")).toHaveAttribute("data-stage", "idle");
  expect(await page.evaluate(() => document.fonts.size)).toBe(1);
  await page.locator("#start").click();
  await expect(page.locator("#ticket")).toBeVisible();
  expect(await page.evaluate(() => document.fonts.size)).toBe(2);
  await load(page, cff);
  await expect(page.locator("#ticket")).toHaveCount(0);
  expect(await page.evaluate(() => document.fonts.size)).toBe(1);
});

test("示例覆盖整套规则，键盘启动与下载无需外发请求", async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("http")) return;
    const url = new URL(request.url());
    if (url.origin !== origin || (request.method() !== "GET" && !url.pathname.startsWith("/_next/")))
      unexpected.push(request.url());
  });
  await ready(page);
  await page.locator(".plate").click();
  for (const checkbox of await page.locator(".rule input").all()) await checkbox.check();
  await page.keyboard.press("Escape");
  const all = selection(greeting, ["latin", "numbers", "symbols", "cjkPunctuation"]);
  await expect(page.locator(".status")).toHaveAccessibleName(
    "缺字检查 " + all.chars.length + "/" + all.chars.length,
  );
  await expect(page.locator(".plate small")).toContainText("+" + all.added);
  await page.locator("#edit").press("Control+Enter");
  await expect(page.locator("#ticket")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.locator("#ticket").press("Enter");
  expect((await download).suggestedFilename()).toBe("Harbor-subset.woff2");
  expect(unexpected).toEqual([]);
});
