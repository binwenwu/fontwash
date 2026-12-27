import { useEffect, useMemo, useRef, useState } from "react";
import { openFont, exportFont, release, type Product, type Source } from "@/lib/font-client";
import {
  cleanStem,
  outputName,
  sample,
  sampleName,
  selection,
  type Stage,
  type Format,
  type Rule,
} from "@/lib/font-model";

type Task = { controller: AbortController; timer: number; kind: "inspect" | "export" };
function stop(job: Task | null) {
  if (job) {
    clearTimeout(job.timer);
    job.controller.abort();
  }
}

export function useLaundry() {
  const [source, setSource] = useState<Source | null>(null);
  const [result, setResult] = useState<Product | null>(null);
  const [text, setText] = useState(sample);
  const [format, setFormat] = useState<Format>("woff2");
  const [rules, setRules] = useState<Rule[]>([]);
  const [name, setName] = useState("");
  const [stage, setStage] = useState<Stage | null>("inspect");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<Task | null>(null);
  const current = useRef<{ src?: Source; out?: Product }>({});
  const untouched = useRef(true);
  const demoPrefix = useRef(false);
  const picked = useMemo(() => selection(text, rules), [text, rules]);
  const { kept, missing } = useMemo(() => {
    const kept: string[] = [],
      missing: string[] = [];
    if (source)
      for (const char of picked.chars)
        (source.coverage.has(char.codePointAt(0)!) ? kept : missing).push(char);
    return { kept, missing };
  }, [source, picked]);
  const canRun = kept.some((c) => !/[\s\p{Cf}]/u.test(c));
  const incompatible = format === "ttf" && !!source && source.info.outline !== "TrueType";

  function cancel() {
    stop(active.current);
    active.current = null;
    setRunning(false);
    setStage(null);
  }
  function invalidate() {
    if (active.current?.kind === "export") cancel();
    release(current.current.out);
    current.current.out = undefined;
    setResult(null);
    if (current.current.src) setError("");
  }
  function begin(kind: Task["kind"]) {
    cancel();
    invalidate();
    setError("");
    setStage("inspect");
    setRunning(kind === "export");
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (active.current?.controller === controller) {
        cancel();
        setError("timeout");
      }
    }, 60000);
    active.current = { controller, timer, kind };
    const signal = controller.signal;
    function report(value: Stage) {
      if (!signal.aborted) setStage(value);
    }
    return { signal, report };
  }
  async function choose(file?: File) {
    const { signal, report } = begin("inspect");
    release(current.current.src);
    current.current.src = undefined;
    setSource(null);
    try {
      const demo = !file;
      if (!file) {
        const response = await fetch("/fonts/" + sampleName, { signal });
        if (!response.ok) throw new Error("badFont");
        file = new File([await response.blob()], sampleName);
      }
      const loaded = await openFont(file, demo, signal, report);
      if (signal.aborted) {
        release(loaded);
        return;
      }
      current.current.src = loaded;
      setSource(loaded);
      if (untouched.current) setText(demo ? sample : "");
      if (!demo && demoPrefix.current) {
        setText((value) => value.slice(sample.length + 1));
        demoPrefix.current = false;
      }
      setName(cleanStem(file.name) + "-subset");
    } catch (e) {
      if (!signal.aborted) setError(e instanceof Error ? e.message : "badFont");
    } finally {
      if (!signal.aborted) cancel();
    }
  }
  useEffect(() => {
    const resource = current.current;
    let disposed = false;
    queueMicrotask(() => {
      if (!disposed) void choose();
    });
    return () => {
      disposed = true;
      stop(active.current);
      release(resource.src);
      release(resource.out);
    };
    // 初次挂载只读取本地示例。choose 使用资源引用，不依赖编辑状态。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function edit(value: string) {
    demoPrefix.current = false;
    untouched.current = false;
    invalidate();
    setText(value);
  }
  function importText(value: string, merge: boolean) {
    // 合并保留用户明确选择的原文。未编辑过的内置试用句不应混入后续用户字体。
    if (merge && text) {
      const keepDemo = demoPrefix.current || (untouched.current && text === sample);
      edit(text + "\n" + value);
      demoPrefix.current = keepDemo;
    } else edit(value);
  }
  function changeFormat(value: Format) {
    if (format === value) return;
    invalidate();
    setFormat(value);
  }
  function toggle(key: Rule) {
    invalidate();
    setRules((last) => (last.includes(key) ? last.filter((item) => item !== key) : [...last, key]));
  }
  async function run(allowMissing: boolean) {
    if (!source || !canRun || incompatible || (missing.length && !allowMissing) || active.current)
      return false;
    const { signal, report } = begin("export");
    try {
      const product = await exportFont(source, format, kept, text, signal, report);
      if (signal.aborted) {
        release(product);
        return false;
      }
      current.current.out = product;
      setResult(product);
      return true;
    } catch (e) {
      if (!signal.aborted) setError(e instanceof Error ? e.message : "failed");
      return false;
    } finally {
      if (!signal.aborted) cancel();
    }
  }
  return {
    rejectFiles: invalidate,
    text,
    source,
    result,
    stage,
    running,
    error,
    kept,
    missing,
    picked,
    format,
    rules,
    name,
    setName,
    filename: outputName(name, format),
    choose,
    edit,
    importText,
    toggle,
    changeFormat,
    cancel,
    run,
    canRun,
    incompatible,
  };
}
export type Laundry = ReturnType<typeof useLaundry>;
