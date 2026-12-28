import { ArrowDownToLine, ChevronDown, FolderOpen, Stamp } from "lucide-react";
import { formats, type Translate, formatBytes } from "@/lib/font-model";
import type { FontJob } from "./use-font-job";
import type { Action } from "./use-desk";
import { useRef } from "react";

type Props = { app: FontJob; t: Translate; action: Action; plain: boolean; busy: boolean };
export function Controls({ app, t, action, plain, busy }: Props) {
  const { format, stage, result, source, filename } = app;
  const startY = useRef<number | null>(null);
  return (
    <div className="console">
      <button
        className="loaded"
        aria-label={
          t("换字体", "Open font") +
          (source ? " · " + (source.sample ? t("示例 ", "Sample ") : "") + source.name : "")
        }
        title={source ? source.name + " · " + source.buffer.byteLength + " B" : undefined}
        onClick={() => action("file")}
      >
        <FolderOpen size={16} />
        <span id="fontName">{source?.name ?? t("换字体", "Open font")}</span>
        {plain && source && <small>{formatBytes(source.buffer.byteLength)}</small>}
      </button>
      <button
        id="knob"
        aria-label={t("输出格式", "Output format")}
        role="slider"
        aria-valuemin={0}
        aria-valuemax={2}
        aria-valuenow={formats.indexOf(format)}
        aria-valuetext={format.toUpperCase()}
        onKeyDown={(e) => {
          const index = formats.indexOf(format);
          const keys: Record<string, number> = {
            ArrowDown: index + 1,
            ArrowUp: index - 1,
            ArrowRight: index + 1,
            ArrowLeft: index - 1,
            Home: 0,
            End: 2,
          };
          if (Object.hasOwn(keys, e.key)) {
            e.preventDefault();
            action(formats[Math.min(2, Math.max(0, keys[e.key]))]);
          }
        }}
        onClick={() => action(formats[(formats.indexOf(format) + 2) % 3])}
      >
        {format.toUpperCase()}
        <ChevronDown size={13} />
      </button>
      <div className="levels">
        {formats.map((f) => (
          <button key={f} aria-pressed={f === format} onClick={() => action(f)}>
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      <button id="start" disabled={!busy && !!stage} className="seal" onClick={() => action("compress")}>
        <Stamp size={16} />
        {busy ? t("取消", "Cancel") : result ? t("再压缩", "Again") : t("压缩", "Compress")}
      </button>
      {result && (
        <button
          id="ticket"
          className="show"
          title={filename}
          aria-label={
            t("下载字体 ", "Download font ") + filename + " · " + formatBytes(result.buffer.byteLength)
          }
          onPointerDown={(e) => {
            if (e.button === 0) {
              startY.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          }}
          onPointerUp={(e) => {
            if (startY.current !== null && e.clientY - startY.current > 24) {
              action("ticket");
              startY.current = null;
            }
          }}
          onPointerCancel={() => (startY.current = null)}
          onClick={(e) => {
            if (!e.detail || startY.current !== null) action("ticket");
            startY.current = null;
          }}
        >
          <ArrowDownToLine size={16} />
          {plain ? t("下载字体", "Download") : formatBytes(result.buffer.byteLength)}
        </button>
      )}
    </div>
  );
}
