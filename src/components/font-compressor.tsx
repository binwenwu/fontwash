"use client";
import { useEffect, useState, useRef, useEffectEvent, type DragEvent } from "react";
import {
  Mail,
  ArrowLeft,
  Volume2,
  VolumeX,
  RotateCcw,
  BookOpen,
  ShieldCheck,
  FileInput,
  X,
  Accessibility,
} from "lucide-react";
import { cssFor, explain, formatBytes, type Translate, type Stage } from "@/lib/font-model";
import { useFontJob } from "./post/use-font-job";
import { useDesk } from "./post/use-desk";
import { Controls } from "./post/controls";
import { Drawer, type Tab } from "./post/drawer";

const stages: Record<Stage, [string, string]> = {
  inspect: ["读取字体", "Reading font"],
  subset: ["提取字形", "Subsetting"],
  pack: ["编码字体", "Encoding"],
  verify: ["读回校验", "Verifying"],
  render: ["对照字形", "Checking glyphs"],
};
const languageKey = "font-compressor-language";

export function FontCompressor() {
  const app = useFontJob();
  const {
    source,
    result,
    text,
    kept,
    missing,
    picked,
    running,
    stage,
    format,
    filename,
    incompatible,
    canRun,
  } = app;
  const [en, setEn] = useState(false),
    [muted, setMuted] = useState(false),
    [near, setNear] = useState(false);
  const [panel, setPanel] = useState<Tab>(),
    [drop, setDrop] = useState<File>(),
    [drag, setDrag] = useState(false);
  const [issue, setIssue] = useState(""),
    [notice, say] = useState(""),
    [dismiss, setDismiss] = useState("");
  const view = useRef<HTMLButtonElement>(null),
    file = useRef<HTMLInputElement>(null),
    shift = useRef(false),
    compose = useRef(false),
    anchor = useRef(0),
    timer = useRef<number>(undefined);
  const t: Translate = (zh, eng) => (en ? eng : zh);
  const problem = issue || app.error || (incompatible ? "cff" : "");
  function notify(message: string) {
    if (en && /渲染|画质/.test(message))
      message = "Reduced detail. Enable hardware acceleration for smoother motion.";
    window.clearTimeout(timer.current);
    say(message);
    timer.current = window.setTimeout(() => say(""), 3500);
  }
  const { canvas, paper, engine, basic, reason, toggle, paint, audio } = useDesk(app, action, notify, en);
  useEffect(() => {
    try {
      if (localStorage.getItem(languageKey) === "en") queueMicrotask(() => setEn(true));
    } catch {}
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "zh-CN";
  }, [en]);
  useEffect(() => {
    engine?.enter(near);
  }, [near, engine]);
  function close() {
    setPanel(undefined);
    setDrop(undefined);
  }
  function tab(which: Tab) {
    paper.current?.blur();
    notify("");
    setPanel(which);
  }
  function pick() {
    close();
    paper.current?.blur();
    file.current?.click();
  }
  function clear() {
    setIssue("");
    setDismiss("");
    notify("");
  }
  function load(f?: File, spool = 1) {
    clear();
    close();
    paper.current?.blur();
    setNear(true);
    shift.current = false;
    audio.play("type");
    void app.choose(f, spool);
  }
  function receive(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    clear();
    const files = e.dataTransfer.files;
    if (files.length !== 1) {
      app.rejectFiles();
      setIssue("many");
      return;
    }
    const f = files[0];
    if (/\.(json|txt)$/i.test(f.name)) {
      setDrop(f);
      tab("rules");
    } else load(f);
  }
  function cancel() {
    app.cancel();
    notify(t("已取消，可重新压缩", "Cancelled. Try again when ready."));
  }
  async function go(allow = false) {
    clear();
    if (stage) {
      cancel();
      return;
    }
    if (!source) {
      pick();
      return;
    }
    if (incompatible || !canRun || (missing.length && !allow && !result)) {
      tab("check");
      return;
    }
    close();
    paper.current?.blur();
    setNear(true);
    engine?.press("compress");
    audio.play("type");
    if (await app.run(allow || !!result)) audio.play("print");
  }
  function locate(char: string) {
    close();
    setNear(true);
    requestAnimationFrame(() => {
      const el = paper.current!;
      const i = el.value.indexOf(char);
      if (i < 0) return;
      el.focus({ preventScroll: !basic });
      el.setSelectionRange(i, i + char.length);
      paint();
    });
  }
  function edit(str: string) {
    setIssue("");
    notify("");
    app.edit(str);
  }
  function action(id: string, pos?: number) {
    const el = paper.current!;
    if (id === "enter") {
      setNear(true);
      return;
    }
    if (id === "rules" || id === "check" || id === "compare") {
      tab(id);
      return;
    }
    if (id === "blur") {
      el.blur();
      return;
    }
    if (id === "edit") {
      notify("");
      setNear(true);
      el.focus({ preventScroll: !basic });
      anchor.current = pos ?? el.selectionStart;
      if (pos !== undefined) el.setSelectionRange(pos, pos);
      paint();
      return;
    }
    if (id === "range" && pos !== undefined) {
      const a = anchor.current;
      el.setSelectionRange(Math.min(pos, a), Math.max(pos, a), pos < a ? "backward" : "forward");
      paint();
      return;
    }
    if (id === "file") {
      pick();
      return;
    }
    if (id === "pair") {
      engine?.press("pair");
      audio.play("print");
      notify(t("两封信，结伴出发！", "Two letters, one journey!"));
      return;
    }
    if (id === "duck") {
      audio.play(id);
      engine?.press(id);
      notify(t("嘎嘎！", "Quack!"));
      return;
    }
    if (id === "compress") {
      void go();
      return;
    }
    if (["song", "latin", "bold"].includes(id)) {
      load(undefined, ["latin", "song", "bold"].indexOf(id));
      return;
    }
    if (id === "woff2" || id === "woff" || id === "ttf") {
      clear();
      app.changeFormat(id);
      audio.play("type");
      return;
    }
    if (id === "ticket" && result) {
      const link = document.createElement("a");
      link.download = filename;
      link.href = result.url;
      link.click();
      audio.play("ticket");
      engine?.tear();
      notify(t("已下载 ", "Downloaded ") + filename);
      return;
    }
    if (id === "css" && result) {
      const css = cssFor(filename, format, result.info.weight);
      const fallback = () => tab("compare");
      if (!navigator.clipboard) fallback();
      else
        void navigator.clipboard.writeText(css).then(() => notify(t("已复制 CSS", "CSS copied")), fallback);
      return;
    }
    if (compose.current) return;
    if (id === "Shift") {
      shift.current = !shift.current;
      notify(shift.current ? t("上档已开启", "Shift on") : t("上档已关闭", "Shift off"));
      return;
    }
    if (id.length !== 1 && !["Backspace", "Enter"].includes(id)) return;
    const end = el.selectionEnd;
    let start = el.selectionStart;
    if (id === "Backspace" && start === end && start > 0)
      start -= Array.from(el.value.slice(Math.max(0, start - 2), start)).at(-1)?.length || 1;
    const insert =
      id === "Enter"
        ? "\n"
        : id === "Backspace"
          ? ""
          : shift.current
            ? (engine?.symbols.get(id) ?? id)
            : id.toLowerCase();
    shift.current = false;
    engine?.press(id);
    audio.play("type");
    el.setRangeText(insert, start, end, "end");
    edit(el.value);
  }
  const key = useEffectEvent((e: KeyboardEvent) => {
    if (e.isComposing || compose.current || panel || e.defaultPrevented) return;
    const el = paper.current!;
    if (e.key === "Escape") {
      if (stage) cancel();
      else if (document.activeElement === el) el.blur();
      else setNear(false);
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void go();
      return;
    }
    if (basic) return;
    if (e.target instanceof HTMLButtonElement && ["Enter", " "].includes(e.key)) return;
    if (e.metaKey || e.altKey || e.ctrlKey) {
      if (!e.altKey && ["v", "a"].includes(e.key.toLowerCase())) el.focus({ preventScroll: true });
      return;
    }
    if (e.key.length === 1 || ["Backspace", "Enter", "Delete", "Shift"].includes(e.key)) {
      if (e.key !== "Shift") el.focus({ preventScroll: true });
      engine?.press(
        e.code.startsWith("Key") ? e.code.slice(3) : e.code.startsWith("Digit") ? e.code.slice(5) : e.key,
      );
      audio.play("type");
    }
  });
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      key(e);
    }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, []);
  function reset() {
    clear();
    paper.current?.blur();
    shift.current = false;
    compose.current = false;
    void app.reset();
  }
  async function paste() {
    const el = paper.current!,
      previous = el.value;
    try {
      const str = await navigator.clipboard.readText();
      if (str && el.isConnected && previous === el.value) {
        el.setRangeText(str, el.selectionStart, el.selectionEnd, "end");
        edit(el.value);
      }
    } catch {
      notify(t("请使用系统粘贴", "Use system paste"));
    }
  }
  const busy = !!stage;
  const total = picked.chars.length;
  const idle = !engine && !basic;
  const help =
    reason === "webgl"
      ? t("WebGL 2 不可用，可直接在这里处理字体。", "WebGL 2 unavailable. Use the editor below.")
      : reason
        ? t("场景暂未载入，字体处理仍可用。", "Scene unavailable. Font processing is ready.")
        : "";
  return (
    <main
      id="office"
      lang={en ? "en" : "zh-CN"}
      data-testid="font-compressor"
      data-app-ready={!!source && !idle}
      data-busy={busy}
      data-stage={stage ?? (result ? "done" : "idle")}
      data-view={near ? "desk" : "room"}
      data-mode={basic ? "basic" : "scene"}
      data-paused={!!panel}
      data-format={format}
      data-bytes={result?.buffer.byteLength}
      data-ribbon={app.ribbon}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDrag(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
      }}
      onDrop={receive}
    >
      {!basic && (
        <canvas
          ref={canvas}
          aria-label={t(
            "点打字机走近，点纸编辑，拉右侧红杆压缩。",
            "Go to the typewriter. Edit the letter and pull the red lever.",
          )}
        />
      )}
      <h1 className={basic ? "" : "sr"}>
        Font Wash <span>{t("海边邮局", "Seaside Post")}</span>
      </h1>
      <input
        type="file"
        hidden
        id="font-file"
        ref={file}
        accept=".woff2,.woff,.otf,.ttf"
        aria-label={t("本机字体文件", "Local font file")}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) load(f);
        }}
      />
      <header className="brass">
        {!basic && (
          <button
            ref={view}
            data-key="view"
            className="view"
            onClick={() => {
              paper.current?.blur();
              setNear(!near);
            }}
          >
            {near ? <ArrowLeft /> : <Mail />}
            {near ? t("返回全景", "Back") : t("走近打字机", "Go to desk")}
          </button>
        )}
        <button
          id="sound"
          title={muted ? t("开启声音", "Enable sound") : t("静音", "Mute")}
          aria-label={muted ? t("开启声音", "Enable sound") : t("静音", "Mute")}
          aria-pressed={muted}
          onClick={() => setMuted(audio.toggle())}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <button aria-label={t("重置", "Reset")} title={t("重置", "Reset")} data-key="reset" onClick={reset}>
          <RotateCcw />
        </button>
        <button
          id="language"
          onClick={() => {
            setEn(!en);
            try {
              localStorage.setItem(languageKey, en ? "zh" : "en");
            } catch {}
          }}
        >
          {t("EN", "中")}
        </button>
        <button
          className="mode"
          aria-label={t("切换基础模式或三维场景", "Switch editor mode")}
          title={basic ? t("打开三维邮局", "3D post office") : t("基础模式", "Basic editor")}
          onClick={toggle}
        >
          {basic ? t("三维邮局", "3D") : <Accessibility />}
        </button>
      </header>
      <nav className="filing" aria-label={t("信件夹", "Letter file")}>
        <button
          className="plate import-tab"
          aria-label={t("文案与规则，导入 TXT 或 JSON", "Text and rules, import TXT or JSON")}
          title={t(
            "信笺全文、导入文案、选择字符范围",
            "Full letter, import text and select character sets",
          )}
          onClick={() => tab("rules")}
        >
          <FileInput />
          <span>{t("文案与规则", "Text & rules")}</span>
          <b>{total}</b>
          {app.rules.length > 0 && <small>+{picked.added}</small>}
        </button>
        <button
          className="status"
          aria-label={t("缺字检查 ", "Coverage ") + kept.length + "/" + total}
          title={t("覆盖与缺字定位", "Coverage")}
          data-warning={!!missing.length}
          onClick={() => tab("check")}
        >
          <ShieldCheck />
          {missing.length ? (
            t("缺 " + missing.length + " 字", missing.length + " missing")
          ) : (
            <span>{t("查缺字", "Check")}</span>
          )}
        </button>
        <button
          id="latch"
          aria-label={t("预览对照与 CSS", "Preview and CSS")}
          onClick={() => tab("compare")}
        >
          <BookOpen />
          <span>{result ? t("对照 · CSS", "CSS") : t("校样", "Proof")}</span>
        </button>
      </nav>
      {basic && (
        <p>{help || t("基础模式 · 所有文件仅在本机处理", "Basic editor · On-device processing")}</p>
      )}
      <textarea
        ref={paper}
        id="edit"
        aria-label={t("需要保留的文字", "Text to keep")}
        style={{ fontFamily: source?.face.family }}
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        value={text}
        placeholder={t("输入文字", "Type here")}
        onChange={(e) => edit(e.target.value)}
        onCompositionStart={() => (compose.current = true)}
        onCompositionEnd={() => {
          compose.current = false;
          engine?.press("type");
          audio.play("type");
        }}
        onFocus={() => {
          if (!basic) {
            setNear(true);
            const c = canvas.current;
            if (c && matchMedia("(pointer:coarse)").matches) c.style.height = c.clientHeight + "px";
          }
        }}
        onBlur={() => {
          if (canvas.current) canvas.current.style.height = "";
        }}
      />
      {!basic && (
        <div className="editing" onPointerDown={(e) => e.preventDefault()}>
          <button onClick={() => paper.current?.select()}>{t("全选", "All")}</button>
          <button onClick={paste}>{t("粘贴", "Paste")}</button>
          <button
            onClick={(event) => {
              paper.current?.blur();
              if (!event.detail) view.current?.focus();
            }}
          >
            {t("完成", "Done")}
          </button>
        </div>
      )}
      <div className="shortcuts">
        {(["latin", "song", "bold"] as const).map((v, i) => (
          <button key={v} aria-pressed={!!source && app.ribbon === i} onClick={() => action(v)}>
            {[t("打字字带", "Type"), t("宋体字带", "Serif"), t("黑体字带", "Sans")][i]}
          </button>
        ))}
        {!basic && (
          <>
            <button id="duck" onClick={() => action("duck")}>
              {t("逗逗小黄鸭", "Duck")}
            </button>
            <button onClick={() => action("pair")}>{t("邮包彩蛋", "Mailbag")}</button>
          </>
        )}
      </div>
      <Controls app={app} t={t} action={action} plain={basic} busy={running} />
      {basic && result && source && (
        <p className="summary">
          {filename} · {formatBytes(source.buffer.byteLength)} → {formatBytes(result.buffer.byteLength)} ·{" "}
          {Math.max(1, Math.round(app.elapsed))} ms
        </p>
      )}
      {idle && (
        <section className="boot" role="status">
          <strong>Font Wash</strong>
          {t("正在打开海边邮局…", "Opening the post office…")}
          <button onClick={toggle}>{t("使用基础模式", "Basic editor")}</button>
        </section>
      )}
      {drag && (
        <div className="dropzone">
          {t("放入一个字体、TXT 或 JSON 文件", "Drop a font, TXT or JSON file")}
        </div>
      )}
      {problem && problem !== dismiss ? (
        <div className="notice" role="alert">
          {explain(t, problem)}
          {!source && <button onClick={() => load()}>{t("恢复示例", "Load sample")}</button>}
          <button
            aria-label={t("关闭", "Close")}
            onClick={() => {
              setDismiss(problem);
              setIssue("");
            }}
          >
            <X />
          </button>
        </div>
      ) : stage && !idle ? (
        <div className="notice" role="status">
          {t(...stages[stage])}
          <button onClick={cancel}>{t("取消", "Cancel")}</button>
        </div>
      ) : notice ? (
        <output className="notice">{notice}</output>
      ) : null}
      <div className="sr" role="status">
        {result
          ? t("压缩完成，已核验", "Subset verified")
          : source
            ? t("字体预览已就绪", "Font ready")
            : ""}
      </div>
      {panel && (
        <Drawer
          app={app}
          t={t}
          tab={panel}
          change={setPanel}
          pick={pick}
          locate={locate}
          close={close}
          dropped={drop}
          consumed={() => setDrop(undefined)}
          confirm={(v) => void go(v)}
        />
      )}
    </main>
  );
}
