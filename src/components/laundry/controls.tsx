import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine } from "lucide-react";
import { formats, formatBytes, type Format, type Translate } from "@/lib/font-model";
import type { Laundry } from "./use-laundry";

export function Dial({ value, change, t }: { value: Format; change: (v: Format) => void; t: Translate }) {
  const index = formats.indexOf(value);
  const pointer = useRef<{ y: number; id: number; initial: number; moved: boolean } | null>(null);
  const [angle, setAngle] = useState<number | null>(null);
  function reset() {
    pointer.current = null;
    setAngle(null);
  }
  return (
    <div className="p dial cream">
      <button
        id="knob"
        role="slider"
        aria-label={t("输出格式", "Output format")}
        aria-valuemin={0}
        aria-valuemax={2}
        aria-valuenow={index}
        aria-valuetext={value.toUpperCase()}
        aria-orientation="vertical"
        onKeyDown={(e) => {
          const keys: Record<string, number> = {
            ArrowDown: index + 1,
            ArrowRight: index + 1,
            ArrowLeft: index - 1,
            ArrowUp: index - 1,
            Home: 0,
            End: 2,
          };
          if (Object.hasOwn(keys, e.key)) {
            e.preventDefault();
            change(formats[Math.max(0, Math.min(2, keys[e.key]))]);
          }
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          pointer.current = { y: e.clientY, id: e.pointerId, initial: index, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const drag = pointer.current;
          if (!drag || drag.id !== e.pointerId) return;
          const dy = e.clientY - drag.y;
          if (!drag.moved && Math.abs(dy) < 4) return;
          drag.moved = true;
          const pos = Math.max(0, Math.min(2, drag.initial + dy / (e.currentTarget.clientHeight * 0.245)));
          change(formats[Math.round(pos)]);
          setAngle((pos - 1) * 38);
        }}
        onPointerUp={(e) => {
          if (pointer.current?.id !== e.pointerId) return;
          if (!pointer.current.moved) change(formats[(index + 1) % 3]);
          reset();
        }}
        onPointerCancel={reset}
        onLostPointerCapture={reset}
        onClick={(e) => {
          if (!e.detail) change(formats[(index + 1) % 3]);
        }}
      >
        <i>
          <b
            id="needle"
            style={{
              transform: "rotate(" + (angle ?? (index - 1) * 38) + "deg)",
              transition: angle === null ? undefined : "none",
            }}
          />
        </i>
      </button>
      <div className="levels">
        {formats.map((f) => (
          <button key={f} aria-pressed={value === f} onClick={() => change(f)}>
            {f.toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  );
}

export function savings(before: number, after: number, t: Translate) {
  if (before === after) return t("大小相同", "Same size");
  const diff = Math.abs(before - after);
  const rate = (diff * 100) / before;
  const value = rate < 0.05 ? "<0.1" : rate > 99.95 && rate < 100 ? ">99.9" : Number(rate.toFixed(1));
  return (after < before ? t("节省 ", "Saved ") : t("增大 ", "Larger ")) + value + "%";
}

export function Receipt({ app, t, rip }: { app: Laundry; t: Translate; rip: () => void }) {
  const { source, result, filename, format } = app;
  const [torn, setTorn] = useState(false);
  const timer = useRef<number>(undefined);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const skip = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!result || !source) return null;
  const before = source.buffer.byteLength,
    after = result.buffer.byteLength;
  function download() {
    if (!result || torn) return;
    const a = document.createElement("a");
    a.download = filename;
    a.href = result.url;
    document.body.appendChild(a);
    a.click();
    a.remove();
    rip();
    setTorn(true);
    timer.current = window.setTimeout(() => setTorn(false), 650);
  }
  return (
    <div className="p tray">
      <button
        id="ticket"
        className={torn ? "torn" : "show"}
        aria-label={t("下载字体", "Download font") + " " + filename}
        title={
          filename +
          " · " +
          t("点击或向下撕取，可重复下载", "Click or pull down. Download again at any time.")
        }
        onPointerDown={(e) => {
          if (e.isPrimary && e.button === 0) {
            drag.current = { x: e.clientX, y: e.clientY };
            skip.current = false;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const y = e.clientY - drag.current.y;
          if (y > 4) {
            e.currentTarget.style.transition = "none";
            e.currentTarget.style.transform =
              "translateY(" +
              Math.min(54, y * 0.55) +
              "px) rotate(" +
              Math.max(-12, Math.min(12, (drag.current.x - e.clientX) * 0.2)) +
              "deg)";
          }
        }}
        onPointerUp={(e) => {
          if (!drag.current) return;
          const y = e.clientY - drag.current.y;
          e.currentTarget.removeAttribute("style");
          drag.current = null;
          skip.current = Math.abs(y) > 6;
          if (y > Math.min(30, e.currentTarget.clientHeight * 0.22)) download();
        }}
        onPointerCancel={(e) => {
          drag.current = null;
          e.currentTarget.removeAttribute("style");
        }}
        onClick={(e) => {
          if (!skip.current || !e.detail) download();
          skip.current = false;
        }}
      >
        <span className="stub">
          <span className="receipt-name">{filename}</span>
          <strong>
            {formatBytes(before)} → {formatBytes(after)}
          </strong>
          <span>{savings(before, after, t)}</span>
          <b>
            <ArrowDownToLine />
            {t("下载 ", "Get ") + format.toUpperCase()}
          </b>
        </span>
      </button>
    </div>
  );
}
