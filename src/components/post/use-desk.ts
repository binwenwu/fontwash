import { useState, useEffect, useRef, useLayoutEffect, useEffectEvent } from "react";
import type { FontJob } from "./use-font-job";
import type { station } from "./scene/scene";
import { formatBytes } from "@/lib/font-model";
import { effects } from "./sound";

type Scene = Awaited<ReturnType<typeof station>>;
export type Action = (id: string, position?: number) => void;

// 字体任务独立于渲染生命周期。切换基础模式或丢失 WebGL 时继续使用同一份文案和结果。
export function useDesk(app: FontJob, act: Action, notify: (message: string) => void, en: boolean) {
  const paper = useRef<HTMLTextAreaElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<Scene>();
  const [basic, setBasic] = useState(false);
  const [reason, setReason] = useState("");
  const initialBasic = useRef(false);
  const [audio] = useState(effects);
  const dispatch = useEffectEvent(act),
    tell = useEffectEvent(notify);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    initialBasic.current = params.get("mode") === "basic";
    if (initialBasic.current) queueMicrotask(() => setBasic(true));
    else if (params.get("view") === "desk") queueMicrotask(() => dispatch("enter"));
    return () => audio.close();
  }, [audio]);
  useEffect(() => {
    const el = canvas.current;
    if (!el || basic || initialBasic.current) return;
    const ctl = new AbortController(),
      { signal } = ctl;
    function fallback(reason: string) {
      if (signal.aborted) return;
      ctl.abort();
      setReason(reason);
      setBasic(true);
      setEngine(undefined);
    }
    el.addEventListener("webglcontextlost", () => fallback("webgl"), { signal });
    const timer = window.setTimeout(() => fallback("slow"), 18000);
    import("./scene/scene")
      .then(({ station }) => {
        signal.throwIfAborted();
        return station(
          el!,
          (id, p) => dispatch(id, p),
          (msg) => tell(msg),
          signal,
        );
      })
      .then((scene) => {
        if (!signal.aborted) setEngine(scene);
      })
      .catch((err) => fallback(err.message === "webgl" ? "webgl" : "assets"))
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [basic]);
  function toggle() {
    initialBasic.current = false;
    setReason("");
    setEngine(undefined);
    setBasic(!basic);
  }
  const { text, source, missing, result, filename, ribbon, format, elapsed } = app;
  function paint() {
    const el = paper.current;
    if (!el || !engine) return;
    engine.write({
      text: el.value,
      family: source?.face.family ?? "serif",
      from: el.selectionStart,
      to: el.selectionEnd,
      focus: document.activeElement === el,
      missing,
      en,
    });
  }
  const update = useEffectEvent(paint);
  useLayoutEffect(() => {
    update();
  }, [engine, source, text, missing, en]);
  useEffect(() => {
    if (!engine) return;
    const el = paper.current!;
    if (document.activeElement !== el) el.setSelectionRange(el.value.length, el.value.length);
    update();
    const ctl = new AbortController();
    for (const evt of ["focus", "blur", "select", "selectionchange"])
      el.addEventListener(evt, () => update(), { signal: ctl.signal });
    return () => ctl.abort();
  }, [engine]);
  useEffect(() => {
    engine?.ribbon(source ? ribbon : -1);
  }, [ribbon, engine, source]);
  useEffect(() => {
    engine?.select(format);
  }, [engine, format]);
  useEffect(() => {
    engine?.language(en);
  }, [engine, en]);
  useLayoutEffect(() => {
    engine?.print({
      name: filename,
      printed: !!result,
      missing: missing.length,
      size: result ? formatBytes(result.buffer.byteLength) : "",
      en,
      elapsed: Math.max(1, Math.round(elapsed)),
    });
  }, [engine, result, filename, missing.length, en, elapsed]);
  return { engine, basic, reason, toggle, canvas, paper, paint, audio };
}
