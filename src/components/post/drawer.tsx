import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Copy, FileText, ShieldCheck, X, ArrowDownToLine } from "lucide-react";
import {
  cssFor,
  unicode,
  ruleKeys,
  ruleNames,
  rules,
  formatBytes,
  explain,
  extractText,
  type Translate,
} from "@/lib/font-model";
import type { FontJob } from "./use-font-job";
export function savings(before: number, after: number, t: Translate) {
  if (before === after) return t("大小相同", "Same size");
  const diff = Math.abs(before - after);
  const rate = (diff * 100) / before;
  const value = rate < 0.05 ? "<0.1" : rate > 99.95 && rate < 100 ? ">99.9" : Number(rate.toFixed(1));
  return (after < before ? t("节省 ", "Saved ") : t("增大 ", "Larger ")) + value + "%";
}

export type Tab = "rules" | "check" | "compare";
type Pane = { app: FontJob; t: Translate };
type Import = { text: string; name: string };
type Parameters = Pane & {
  tab: Tab;
  change: (tab: Tab) => void;
  close: () => void;
  locate: (char: string) => void;
  pick: () => void;
  confirm: (partial?: boolean) => void;
  dropped?: File;
  consumed: () => void;
};

function Clipboard({ text, label, t }: { text: string; label: string; t: Translate }) {
  const [state, setState] = useState("idle");
  const timer = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <>
      <button
        className="action"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setState("done");
          } catch {
            setState("manual");
          }
          clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setState("idle"), 3000);
        }}
      >
        {state === "done" ? <Check /> : <Copy />}
        {state === "done" ? t("已复制", "Copied") : label}
      </button>
      {state === "manual" && (
        <textarea
          className="manual-copy"
          aria-label={label}
          readOnly
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          value={text}
        />
      )}
    </>
  );
}
function RulePanel({ app, t, dropped, consumed, close, pick, confirm }: Parameters) {
  const [file, setFile] = useState<Import>();
  const [message, setMessage] = useState("");
  const counter = useRef(0);
  async function read(file: File) {
    const id = ++counter.current;
    setMessage("");
    setFile(undefined);
    try {
      if (file.size > 2097152) throw new Error("textLimit");
      const text = extractText(file.name, await file.arrayBuffer());
      if (counter.current === id) setFile({ text, name: file.name });
    } catch (e) {
      if (counter.current === id) setMessage(e instanceof Error ? e.message : "textType");
    }
  }
  useEffect(() => {
    if (dropped) queueMicrotask(() => void read(dropped));
  }, [dropped]);
  const input = useRef<HTMLInputElement>(null);
  function apply(merge: boolean) {
    if (file) {
      app.importText(file.text, merge);
      consumed();
      setFile(undefined);
      setMessage(merge ? "merged" : "replaced");
    }
  }
  return (
    <>
      <div className="line">
        <h3>{t("信笺全文", "Full letter")}</h3>
        <input
          ref={input}
          hidden
          type="file"
          id="text-file"
          accept=".json,.txt"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void read(f);
            e.target.value = "";
          }}
        />
        <button className="action" onClick={() => input.current?.click()}>
          <FileText />
          TXT / JSON
        </button>
      </div>
      <textarea
        className="letter-text"
        aria-label={t("信笺全文", "Full letter")}
        value={app.text}
        onChange={(e) => app.edit(e.target.value)}
        style={{ fontFamily: app.source?.face.family }}
        spellCheck={false}
        onKeyDown={(e) => {
          if (!e.nativeEvent.isComposing && (e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            confirm();
          }
        }}
      />
      <p>
        {t(
          "使用 UTF-8。嵌套 JSON 只取字符串值，按行排列。",
          "UTF-8. Only string values from nested JSON are imported, one per line.",
        )}
      </p>
      {message && (
        <p role="status">
          {message === "merged"
            ? t("已追加到信笺", "Text appended")
            : message === "replaced"
              ? t("已替换信笺文案", "Text replaced")
              : explain(t, message)}
        </p>
      )}
      {file && (
        <section className="import">
          <strong>{file.name}</strong>
          <pre>
            {file.text.slice(0, 480)}
            {file.text.length > 480 ? "…" : ""}
          </pre>
          <div className="line">
            <button className="action" onClick={() => apply(true)}>
              {t("合并到末尾", "Append")}
            </button>
            <button className="action primary" onClick={() => apply(false)}>
              {t("替换原文", "Replace text")}
            </button>
          </div>
        </section>
      )}
      <div className="line">
        <div className="file-detail">
          {app.source
            ? (app.source.sample ? t("示例 · ", "Sample · ") : "") +
              app.source.name +
              " · " +
              formatBytes(app.source.buffer.byteLength)
            : t("尚未选择字体", "No font selected")}
        </div>
        <button className="action" onClick={pick}>
          {t("换字体", "Font")}
        </button>
      </div>
      <hr />
      <div className="line">
        <h3>{t("额外保留", "Also keep")}</h3>
        <strong>
          {app.picked.typed} + {app.picked.added} = {app.picked.chars.length}
        </strong>
      </div>
      <p>
        {t(
          "按 Unicode 码点去重，保留空格和组合符，忽略换行和制表符。",
          "Unique Unicode code points, including spaces and combining marks. Tabs and line breaks are ignored.",
        )}
      </p>
      {ruleKeys.map((key) => (
        <label key={key} className="rule">
          <input
            type="checkbox"
            aria-label={t(...ruleNames[key])}
            checked={app.rules.includes(key)}
            onChange={() => app.toggle(key)}
          />
          <span>
            <b>{t(...ruleNames[key])}</b>
            <small>{rules[key]}</small>
          </span>
          <b>+{app.picked.gains[key]}</b>
        </label>
      ))}
      <hr />
      <Naming app={app} t={t} />
      <div className="line">
        <button
          className="linklike"
          onClick={() => {
            close();
            void app.reset(true);
          }}
        >
          {t("试用经典文案和黑体", "Classic sample")}
        </button>
        <button
          className="linklike"
          onClick={() => {
            close();
            void app.choose();
          }}
        >
          {t("重新装入示例字体", "Reload sample font")}
        </button>
      </div>
    </>
  );
}

function Naming({ app, t }: Pane) {
  return (
    <label className="naming">
      {t("输出名称", "File name")}
      <span>
        <input
          maxLength={100}
          aria-label={t("输出名称", "File name")}
          value={app.name}
          onChange={(e) => app.setName(e.target.value)}
        />
        <b>.{app.format}</b>
      </span>
    </label>
  );
}
function CheckPanel({ app, t, locate, pick, confirm }: Parameters) {
  const [page, setPage] = useState(0);
  const { source, missing, result, kept, picked } = app;
  const pages = Math.ceil(missing.length / 36);
  if (!source)
    return (
      <button className="action primary" onClick={pick}>
        {t("选择本机字体", "Choose local font")}
      </button>
    );
  return (
    <>
      <div className="line">
        <h3>
          {t("原字体覆盖", "Source coverage")} {kept.length} / {picked.chars.length}
        </h3>
        <button className="action" onClick={pick}>
          {t("换字体", "Change font")}
        </button>
      </div>
      <p>
        {source.name} · {formatBytes(source.buffer.byteLength)} · {source.info.outline} ·{" "}
        {t("字重", "Weight")} {source.info.weight}
      </p>
      {source.info.axes.length > 0 && (
        <p>
          {t("可变轴", "Axes")}{" "}
          {source.info.axes
            .map((axis) => {
              const [key, min, , max] = axis.split(":");
              return key + " " + min + "–" + max;
            })
            .join(" · ")}
        </p>
      )}
      {!missing.length ? (
        <p>
          {picked.chars.length
            ? app.canRun
              ? t("原字体包含全部所选字符。", "The source covers every selected character.")
              : explain(t, "noInk")
            : t("在信笺输入文字，或开启保留规则。", "Type on the letter or enable a character rule.")}
        </p>
      ) : (
        <>
          <p className="caution">
            {t("原字体缺少 ", "Missing from source ")}
            {missing.length}
            {t(
              " 个字符。信笺中的系统补字不会写入文件。",
              " characters. Fallback on the paper is not exported.",
            )}
          </p>
          <p>
            {t(
              "点字符定位到原文。灰色项仅来自保留规则。",
              "Click a character to locate it. Dimmed items come from rules only.",
            )}
          </p>
          <div className="missing-list">
            {missing.slice(page * 36, page * 36 + 36).map((c) => (
              <button key={c} disabled={!app.text.includes(c)} onClick={() => locate(c)}>
                <b>{/\s/u.test(c) ? "␣" : c}</b>
                {unicode(c)}
              </button>
            ))}
          </div>
          {pages > 1 && (
            <div className="line">
              <button disabled={page === 0} onClick={() => setPage(page - 1)}>
                ←
              </button>
              {page + 1} / {pages}
              <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
                →
              </button>
            </div>
          )}
          <Clipboard text={missing.join("")} label={t("复制全部缺字", "Copy missing characters")} t={t} />
          {!app.canRun && (
            <p className="caution">
              {t(
                "没有可导出的可见字符，请换字体或修改文字。",
                "No visible characters covered. Change the font or text.",
              )}
            </p>
          )}
        </>
      )}
      {app.incompatible && <p className="caution">{explain(t, "cff")}</p>}
      {result ? (
        <p className="verified">
          <ShieldCheck />
          {t("导出已核验，原有字符丢失 0 个。", "Verified output. No covered characters lost.")}
        </p>
      ) : (
        app.canRun &&
        !app.incompatible && (
          <button className="action primary confirm" disabled={app.running} onClick={() => confirm(true)}>
            {missing.length
              ? t(
                  "仅导出已覆盖的 " + kept.length + " 个字符",
                  "Export only " + kept.length + " covered characters",
                )
              : t("开始压缩", "Compress font")}
            <ChevronRight />
          </button>
        )
      )}
    </>
  );
}

function Comparison({ app, t, pick }: Parameters) {
  const [fallback, setFallback] = useState(false);
  const { source, result, missing, filename, format } = app;
  if (!source)
    return (
      <button className="action primary" onClick={pick}>
        {t("选择本机字体", "Choose local font")}
      </button>
    );
  const absent = new Set(missing);
  // 交替出现缺字时每段都会创建标记。限制示例长度，避免大文案创建海量 DOM 节点。
  const full = app.text.trim() ? app.text : app.picked.chars.join("");
  const preview = full.slice(0, 2048).replace(/[\uD800-\uDBFF]$/, "");
  // 按缺字边界分段，让同一段中的 kerning 和连字继续由排版引擎处理。
  const chunks: { missing: boolean; text: string }[] = [];
  if (absent.size)
    for (const c of preview) {
      const missing = absent.has(c);
      const previous = chunks.at(-1);
      if (previous && previous.missing === missing) previous.text += c;
      else chunks.push({ missing, text: c });
    }
  const output = absent.size
    ? chunks.map(({ missing, text }, index) =>
        missing ? <mark key={index}>{fallback ? text : "□".repeat(Array.from(text).length)}</mark> : text,
      )
    : preview;
  return (
    <>
      {result && (
        <>
          <div className="line">
            <h3>
              {formatBytes(source.buffer.byteLength)} → {formatBytes(result.buffer.byteLength)}
            </h3>
            <strong>{savings(source.buffer.byteLength, result.buffer.byteLength, t)}</strong>
          </div>
          <p className="timing">
            {source.buffer.byteLength.toLocaleString("en-US")} B →{" "}
            {result.buffer.byteLength.toLocaleString("en-US")} B ·{" "}
            {t("处理和校验", "Processing and checks")} {Math.max(1, Math.round(app.elapsed))} ms
          </p>
          <p className="verified">
            <ShieldCheck />
            {t("已核验", "Verified")} {app.kept.length} / {app.kept.length} · {result.info.glyphs}{" "}
            {t("个字形", "glyphs")} · {result.info.outline}
          </p>
        </>
      )}
      {missing.length > 0 && (
        <label className="caution">
          <input type="checkbox" checked={fallback} onChange={(e) => setFallback(e.target.checked)} />
          {t("显示系统补字（标色内容不在字体中）", "Show fallback (marked text is not in the font)")}
        </label>
      )}
      {preview.length < full.length && (
        <p>
          {t(
            "仅展示开头片段，导出会处理完整文案。",
            "Only the opening sample is shown. Export includes the full text.",
          )}
        </p>
      )}
      <div className="samples">
        {[source, result].map((font, i) => (
          <section key={i}>
            <h3>{i ? t("导出字体", "Subset") : t("原字体", "Original")}</h3>
            {font ? (
              <div className="preview-text" style={{ fontFamily: font.face.family }}>
                {output}
              </div>
            ) : (
              <p>{t("压缩后在这里对照。", "Compress to compare.")}</p>
            )}
          </section>
        ))}
      </div>
      <hr />
      <Naming app={app} t={t} />
      {result && (
        <>
          <p className="filename">
            {filename} · {result.buffer.byteLength.toLocaleString("en-US")} B
          </p>
          <div className="line">
            <a className="action primary" href={result.url} download={filename}>
              <ArrowDownToLine />
              {t("下载字体", "Download font")}
            </a>
            <Clipboard
              key={filename}
              text={cssFor(filename, format, result.info.weight)}
              label={t("复制 CSS", "Copy CSS")}
              t={t}
            />
          </div>
          <pre>{cssFor(filename, format, result.info.weight)}</pre>
        </>
      )}
    </>
  );
}
export function Drawer(props: Parameters) {
  const { t, tab, change, close } = props;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!,
      previous = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-label={t("信件夹", "Letter file")}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <div className="drawer-head">
          <h2>{t("信件夹", "Letter file")}</h2>
          <button aria-label={t("关闭", "Close")} onClick={close}>
            <X />
          </button>
        </div>
        <div className="tabs">
          {(["rules", "check", "compare"] as const).map((item, i) => (
            <button key={item} aria-pressed={tab === item} onClick={() => change(item)}>
              {
                [
                  t("文案与规则", "Text & rules"),
                  t("缺字检查", "Coverage"),
                  t("对照与 CSS", "Compare & CSS"),
                ][i]
              }
            </button>
          ))}
        </div>
        <div className="sheet" key={tab}>
          {tab === "rules" ? (
            <RulePanel {...props} />
          ) : tab === "check" ? (
            <CheckPanel {...props} />
          ) : (
            <Comparison {...props} />
          )}
        </div>
        <div className="drawer-bottom">
          <small>{t("字体和文字仅在本机处理", "Files and text stay on this device")}</small>
          <button onClick={close}>{t("返回邮局", "Back")}</button>
          {tab !== "check" && (
            <button className="primary" onClick={() => props.confirm()}>
              {props.app.running ? t("取消", "Cancel") : t("压缩", "Compress")}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
