"use client";
import { useEffect, useRef, useState, type DragEvent, type ChangeEvent } from "react";
import { ChevronRight, LockKeyhole, Pencil, Settings2, X, FileInput } from "lucide-react";
import { sample, explain, formatBytes, type Translate, type Lang, type Stage } from "@/lib/font-model";
import { useLaundry } from "./laundry/use-laundry";
import { mountDrum } from "./laundry/drum";
import { createSounds } from "./laundry/sound";
import { Brand, Speaker, Bolts, Eject, Shell, Sock } from "./laundry/hardware";
import { Dial, Receipt } from "./laundry/controls";
import { Drawer, type Tab } from "./laundry/drawer";
import "./laundry/laundry.css";

const stageNames: Record<Stage, [string, string]> = {
  inspect: ["读字体", "Reading"],
  subset: ["选字形", "Subset"],
  pack: ["编码中", "Packing"],
  verify: ["读回中", "Checking"],
  render: ["验字形", "Testing"],
};
export function FontCompressor() {
  const app = useLaundry();
  const { source, result, stage, missing, kept, running, format, text, canRun, incompatible } = app;
  const [lang, setLang] = useState<Lang>("zh");
  const t: Translate = (zh, en) => (lang === "zh" ? zh : en);
  const [muted, setMuted] = useState(false);
  const [panel, setPanel] = useState<Tab>();
  const [dragging, setDragging] = useState(false);
  const [dropped, setDropped] = useState<File>();
  const [fileError, setFileError] = useState("");
  const [speech, setSpeech] = useState("");
  const [sounds] = useState(createSounds);
  const el = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const glass = useRef<HTMLCanvasElement>(null);
  const duck = useRef<HTMLButtonElement>(null);
  const cloth = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof mountDrum>>(null);
  const timer = useRef<number>(undefined);
  const family = source?.face.family ?? "sans-serif";
  const [dismissed, setDismissed] = useState("");
  const problem = fileError || app.error || (incompatible ? "cff" : "");
  useEffect(() => {
    const drum = mountDrum(glass.current!, duck.current!, cloth.current!);
    scene.current = drum;
    return () => {
      drum.dispose();
      sounds.dispose();
      clearTimeout(timer.current);
    };
  }, [sounds]);
  useEffect(() => {
    if (text === sample && missing.length === 0) scene.current?.letters(Array.from(new Set(text)), family);
    else scene.current?.letters(kept, family);
  }, [family, kept, missing.length, text]);
  useEffect(() => {
    scene.current?.run(running);
  }, [running]);
  useEffect(() => {
    const area = el.current!;
    function fit() {
      const w = area.clientWidth;
      if (!w) return;
      let size = w * 0.141;
      const min = Math.min(size, Math.max(16, size * 0.32));
      if (area.value.length > 1300) size = min;
      area.style.fontSize = size + "px";
      while (size > min && area.scrollHeight > area.clientHeight + 2) {
        size = Math.max(min, size * 0.94);
        area.style.fontSize = size + "px";
      }
    }
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    return () => observer.disconnect();
  }, [text, family]);
  useEffect(() => {
    try {
      if (localStorage.getItem("font-compressor-language") === "en") queueMicrotask(() => setLang("en"));
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  }, [lang]);
  useEffect(() => {
    if (!running) return;
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape" && !panel) app.cancel();
    }
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [running, panel, app]);
  function say(message: string) {
    setSpeech(message);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSpeech(""), 1660);
  }
  function close() {
    setPanel(undefined);
    setDropped(undefined);
  }
  function pick() {
    close();
    file.current?.click();
  }
  function changeFont(f: File) {
    close();
    sounds.clunk();
    setDismissed("");
    setFileError("");
    void app.choose(f);
  }
  function choose(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) changeFont(f);
  }
  function drop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length !== 1) {
      app.rejectFiles();
      setFileError("many");
      setDismissed("");
      return;
    }
    const f = e.dataTransfer.files[0];
    if (/\.(txt|json)$/i.test(f.name)) {
      setDropped(f);
      setPanel("rules");
      return;
    }
    changeFont(f);
  }
  async function go(confirm = false) {
    if (running) {
      app.cancel();
      sounds.clunk();
      return;
    }
    if (!source) {
      pick();
      return;
    }
    if (incompatible) {
      setPanel("check");
      return;
    }
    if (!canRun || (!confirm && missing.length && !result)) {
      setPanel("check");
      return;
    }
    close();
    setDismissed("");
    setFileError("");
    sounds.clunk();
    if (await app.run(confirm || !!result)) sounds.chime();
  }
  function locate(c: string) {
    close();
    requestAnimationFrame(() => {
      const area = el.current!,
        pos = area.value.indexOf(c);
      if (pos >= 0) {
        area.focus();
        area.setSelectionRange(pos, pos + c.length);
        area.blur();
        area.focus();
      }
    });
  }
  const caption = stage
    ? t(...stageNames[stage])
    : !source
      ? t("选字体", "Choose")
      : incompatible
        ? t("换格式", "Format")
        : missing.length && !result
          ? t("查缺字", "Check")
          : result
            ? t("再洗一次", "Again")
            : t("开始压缩", "Start");
  const count = app.picked.chars.length;
  const activeRules = { latin: "Aa", numbers: "09", symbols: "#", cjkPunctuation: "。" };
  const note = app.rules.map((k) => activeRules[k]).join(" ");
  const status = missing.length
    ? t("缺 " + missing.length + " 字", missing.length + " missing")
    : result
      ? t("已核验", "Verified")
      : t("本机处理", "On device");
  return (
    <main
      id="laundry"
      data-testid="font-compressor"
      data-app-ready={!!source}
      data-busy={!!stage}
      data-stage={stage ?? (result ? "done" : "idle")}
      lang={lang === "zh" ? "zh-CN" : "en"}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={drop}
    >
      <div className={"machine" + (running ? " running" : "")}>
        <h1 className="sr">Font Compressor · {t("字体洗衣店", "Font Laundry")}</h1>
        <header>
          <Brand />
          <div className="p tools">
            <button
              id="sound"
              aria-pressed={muted}
              aria-label={muted ? t("开启声音", "Enable sound") : t("静音", "Mute")}
              onClick={() => {
                sounds.mute(!muted);
                setMuted(!muted);
              }}
            >
              <Speaker />
            </button>
            <i />
            <button
              id="language"
              aria-label={t("EN", "中文")}
              onClick={() => {
                const next = lang === "zh" ? "en" : "zh";
                setLang(next);
                try {
                  localStorage.setItem("font-compressor-language", next);
                } catch {}
              }}
            >
              {t("中文 / EN", "EN / 中文")}
            </button>
          </div>
        </header>
        <Shell />
        <button
          className="p handle-label"
          aria-label={t("文案与规则", "Text and rules")}
          onClick={() => setPanel("rules")}
        >
          <Settings2 />
          {t("文案与规则", "Text & rules")}
        </button>
        <input
          hidden
          type="file"
          id="font-file"
          ref={file}
          aria-label={t("本机字体文件", "Local font file")}
          accept=".ttf,.otf,.woff,.woff2"
          onChange={choose}
        />
        <div className="p deck orange">
          <i className="screw deck-screw desktop" />
          <div id="bay">
            <button
              id="tape"
              key={family}
              onClick={pick}
              title={
                source ? source.name + " · " + source.buffer.byteLength + " B" : t("选择字体", "Choose font")
              }
            >
              <span id="fontName">
                {source ? (
                  <>
                    <b>{source.name.slice(0, source.name.lastIndexOf("."))}</b>
                    {source.name.slice(source.name.lastIndexOf("."))}
                  </>
                ) : stage ? (
                  t("读取中…", "Reading…")
                ) : (
                  t("放入字体", "Insert font")
                )}
              </span>
              {source && (
                <small>
                  {source.sample ? t("示例 · ", "Sample · ") : ""}
                  {formatBytes(source.buffer.byteLength)}
                </small>
              )}
            </button>
          </div>
          <button id="eject" className="blue" onClick={pick}>
            <Eject />
            {t("换字体", "Font")}
          </button>
        </div>
        <div className="p roll">
          <div className="roller cream">
            <b />
          </div>
          <div className="paper">
            <textarea
              id="edit"
              ref={el}
              aria-label={t("需要保留的文字", "Text to keep")}
              value={text}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              placeholder={t("输入文字", "Type here")}
              style={{ fontFamily: family + ", sans-serif" }}
              onChange={(e) => app.edit(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") void go();
              }}
            />
            <button
              id="pen"
              aria-label={t("编辑文字", "Edit text")}
              onClick={() => {
                el.current?.focus();
                el.current?.select();
              }}
            >
              <Pencil />
            </button>
            <button
              className="import-tab"
              onClick={() => setPanel("rules")}
              aria-label={t("导入 TXT 或 JSON", "Import TXT or JSON")}
            >
              <FileInput />
              {t("导入", "Import")}
            </button>
          </div>
        </div>
        <div className="p door">
          <div className="gasket">
            <div className="glass">
              <canvas className="full" id="drum" width="900" height="900" ref={glass} aria-hidden />
              <button
                id="duck"
                ref={duck}
                aria-label={t("逗逗小黄鸭", "Tap the duck")}
                onClick={() => {
                  sounds.quack();
                  scene.current?.quack();
                  say(t("嘎嘎！", "Quack!"));
                }}
              />
              <div id="speech" role="status" className={speech ? "pop" : ""}>
                {speech}
              </div>
            </div>
          </div>
          <Bolts />
          <button
            id="latch"
            className={result ? "blue ready" : "blue"}
            aria-label={t("预览对照与 CSS", "Preview and CSS")}
            onClick={() => {
              sounds.tick();
              scene.current?.spin();
              setPanel("compare");
            }}
          >
            {result ? t("对照 · CSS", "CSS") : t("预览", "View")}
          </button>
        </div>
        <button
          id="sock"
          className="p"
          aria-label={t("找另一只袜子", "Find the matching sock")}
          onClick={() => {
            sounds.pair();
            scene.current?.pair();
            say(t("配成一双！", "A pair!"));
          }}
        >
          <Sock />
        </button>
        <button
          className="p plate cream"
          onClick={() => setPanel("rules")}
          aria-label={t("保留规则与文件名", "Rules and file name")}
        >
          <i className="screw" />
          <span id="count" className={count > 999 ? "wide" : count > 99 ? "long" : ""}>
            <strong>{count}</strong> {t("个字符", "chars")}
          </span>
          {note && (
            <small>
              {note} +{app.picked.added}
            </small>
          )}
          <i className="screw" />
        </button>
        <button
          className={"p status" + (missing.length || incompatible ? " warning" : "")}
          onClick={() => setPanel("check")}
          aria-label={t("缺字检查", "Coverage") + " " + kept.length + "/" + count}
        >
          <i className="lamp" />
          <span>
            {!missing.length && <LockKeyhole />}
            {status}
            <ChevronRight />
          </span>
        </button>
        <Dial
          value={format}
          change={(f) => {
            if (f !== format) {
              sounds.tick();
              app.changeFormat(f);
              setDismissed("");
            }
          }}
          t={t}
        />
        <button
          className="p blue"
          id="start"
          aria-label={running ? t("取消", "Cancel") : caption}
          disabled={!running && (!!stage || (!!source && !app.picked.chars.some((c) => !/\s/u.test(c))))}
          onClick={() => void go()}
        >
          <span>{caption}</span>
          {running && <small>{t("取消", "Cancel")}</small>}
        </button>
        <div className="p outlet orange" />
        {result && <Receipt app={app} t={t} rip={sounds.rip} key={result.url} />}
        <canvas className="full grain" ref={cloth} aria-hidden />
        <div className="sr" role="status">
          {result
            ? t("压缩完成，已核验", "Subset verified")
            : stage
              ? t(...stageNames[stage])
              : source
                ? t("字体预览已就绪", "Font ready")
                : ""}
        </div>
      </div>
      {dragging && (
        <div className="dropzone">{t("放入字体或 TXT / JSON 文案", "Drop a font, TXT or JSON")}</div>
      )}
      {problem && problem !== dismissed && (
        <div className="notice" role="alert">
          {explain(t, problem)}
          {!source && (
            <button
              onClick={() => {
                setDismissed("");
                void app.choose();
              }}
            >
              {t("恢复示例", "Load sample")}
            </button>
          )}
          <button
            aria-label={t("关闭", "Close")}
            onClick={() => {
              setDismissed(problem);
              setFileError("");
            }}
          >
            <X />
          </button>
        </div>
      )}
      {panel && (
        <Drawer
          t={t}
          app={app}
          tab={panel}
          change={setPanel}
          pick={pick}
          close={close}
          locate={locate}
          confirm={() => void go(true)}
          dropped={dropped}
        />
      )}
    </main>
  );
}
